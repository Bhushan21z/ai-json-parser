import OpenAI from "openai";
import { GoogleGenAI } from "@google/genai";
import { z } from "zod";

export interface AIDataParserConfig {
  provider: "openai" | "google";
  model: string;
  temperature?: number;
  maxTokens?: number;
  timeout?: number;
}

export interface ParseOptions {
  strict?: boolean;
  retries?: number;
  customInstructions?: string;
}

export class AIDataParser {
  private config: AIDataParserConfig;
  private openai?: OpenAI;
  private google?: GoogleGenAI;

  constructor(config: AIDataParserConfig) {
    this.config = config;

    if (config.provider === "openai") {
      const apiKey = process.env.OPENAI_API_KEY;
      if (!apiKey) throw new Error("OPENAI_API_KEY not set in environment variables");
      this.openai = new OpenAI({ apiKey });
    }

    if (config.provider === "google") {
      const apiKey = process.env.GOOGLE_API_KEY;
      if (!apiKey) throw new Error("GOOGLE_API_KEY not set in environment variables");
      this.google = new GoogleGenAI({ apiKey });
    }
  }

  async parseToSchema<T = any>(
    inputData: any,
    targetSchema: object | string,
    options: ParseOptions = {}
  ): Promise<T> {
    const { strict = true, retries = 2, customInstructions = "" } = options;

    const inputString = typeof inputData === "string"
      ? inputData
      : JSON.stringify(inputData, null, 2);

    const schemaString = typeof targetSchema === "string"
      ? targetSchema
      : JSON.stringify(targetSchema, null, 2);

    const systemPrompt = this.buildSystemPrompt(schemaString, strict, customInstructions);

    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        let content: string | undefined;

        if (this.config.provider === "openai" && this.openai) {
          const response = await this.openai.responses.create({
            model: this.config.model,
            input: [
              { role: "system", content: systemPrompt },
              { role: "user", content: inputString },
            ],
            temperature: this.config.temperature ?? 0.1,
            max_output_tokens: this.config.maxTokens ?? 4000,
          });
          content = response.output_text;
        }

        if (this.config.provider === "google" && this.google) {
          const response = await this.google.models.generateContent({
            model: this.config.model,
            contents: [
              {
                role: "user",
                parts: [
                  { text: `${systemPrompt}\n\n${inputString}` }
                ]
              }
            ]
          });
          
          content = response.text?.replace(/```json\s*/gi, "")
                      .replace(/```\s*$/gi, "")
                      .trim();
        }

        if (!content) {
          throw new Error("No response content received from AI");
        }

        const parsed = JSON.parse(content);

        if (strict) {
          this.validateSchema(parsed, targetSchema);
        }

        return parsed as T;
      } catch (error) {
        if (attempt === retries) {
          throw new Error(
            `Failed to parse data after ${retries + 1} attempts: ${error}`
          );
        }
        await new Promise(resolve => setTimeout(resolve, 1000 * (attempt + 1)));
      }
    }

    throw new Error("Unexpected error in parseToSchema");
  }

  async parseWithZod<T>(
    inputData: any,
    zodSchema: z.ZodSchema<T>,
    options: ParseOptions = {}
  ): Promise<T> {
    const exampleSchema = this.createExampleFromZodSchema(zodSchema);
    const result = await this.parseToSchema(inputData, exampleSchema, options);
    return zodSchema.parse(result);
  }

  async parseToMultipleSchemas<T = any>(
    inputData: any,
    possibleSchemas: Array<{ name: string; schema: object | string }>,
    options: ParseOptions = {}
  ): Promise<{ schemaName: string; data: T; confidence: number }> {
    const results = await Promise.allSettled(
      possibleSchemas.map(async ({ name, schema }) => {
        const data = await this.parseToSchema<T>(inputData, schema, { ...options, retries: 0 });
        return { schemaName: name, data, confidence: this.calculateConfidence(data, schema) };
      })
    );

    const successful = results
      .filter((r): r is PromiseFulfilledResult<any> => r.status === "fulfilled")
      .map(r => r.value)
      .sort((a, b) => b.confidence - a.confidence);

    if (successful.length === 0) {
      throw new Error("Failed to parse data into any of the provided schemas");
    }

    return successful[0];
  }

  private buildSystemPrompt(schema: string, strict: boolean, customInstructions: string): string {
    return `You are a data parser that transforms any input data into a specific JSON format.

TARGET SCHEMA:
${schema}

INSTRUCTIONS:
1. Analyze the input data carefully
2. Extract relevant information and map it to the target schema structure
3. If data is missing, use null or reasonable defaults based on the field type
4. Maintain data types as specified in the schema
5. Always return valid JSON that matches the target structure
6. If the input data doesn't contain relevant information for a field, make reasonable assumptions or use null
${strict ? "7. The output MUST exactly match the schema structure - no extra fields allowed" : "7. You may include additional fields if they provide value"}
${customInstructions ? `\nADDITIONAL INSTRUCTIONS:\n${customInstructions}` : ""}

Return only the parsed JSON object, no explanations or additional text.`;
  }

  private validateSchema(parsed: any, targetSchema: object | string): void {
    if (typeof targetSchema === "string") return;

    const schemaKeys = Object.keys(targetSchema);
    for (const key of schemaKeys) {
      if (!(key in parsed)) {
        throw new Error(`Missing required field: ${key}`);
      }
    }
  }

  private createExampleFromZodSchema(schema: z.ZodSchema<any>): object {
    try {
      return schema.parse({});
    } catch {
      return {};
    }
  }

  private calculateConfidence(data: any, schema: object | string): number {
    if (typeof schema === "string") return 0.5;

    const schemaKeys = Object.keys(schema);
    const matchingKeys = schemaKeys.filter(key => key in data && data[key] !== null);
    return matchingKeys.length / schemaKeys.length;
  }
}
