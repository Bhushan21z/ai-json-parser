# AI Data Parser

A powerful NPM package that uses AI (OpenAI or Google GenAI) to parse any data format into specific JSON schemas.  
Perfect for handling inconsistent data sources and transforming them into structured formats.

---

## ✨ Features

- 🤖 AI-powered data transformation using **OpenAI** or **Google GenAI**
- 📋 Parse any data format (text, CSV, JSON, logs, etc.) into structured JSON
- 🛡️ Built-in validation and error handling
- 🔄 Configurable retry attempts for reliability
- 🎯 Zod schema integration for type safety
- 📊 Support for multiple possible schemas
- ⚡ Written in TypeScript with full type safety

---

## 📦 Installation

```bash
npm install ai-data-parser
```

# Quick Start

## Example with OpenAI

```js
import { AIDataParser } from 'ai-data-parser';

const parser = new AIDataParser({
  provider: 'openai',
  apiKey: process.env.OPENAI_API_KEY!,
  model: 'gpt-4o-mini'
});

// Define your target schema
const schema = {
  name: "string",
  email: "string",
  age: "number"
};

// Parse messy data
const messyData = "John is 25 and his email is john@email.com";
const result = await parser.parseToSchema(messyData, schema);

console.log(result);
// ✅ { name: "John", email: "john@email.com", age: 25 }
```

## Example with Google GenAI

```js
import { AIDataParser } from 'ai-data-parser';

const parser = new AIDataParser({
  provider: 'google',
  apiKey: process.env.GOOGLE_API_KEY!,
  model: 'gemini-2.5-flash'
});

const schema = {
  company: "string",
  founded: "number",
  employees: "number"
};

const messyData = "OpenAI was founded in 2015 and has around 1000+ employees.";
const result = await parser.parseToSchema(messyData, schema);

console.log(result);
// ✅ { company: "OpenAI", founded: 2015, employees: 1000 }
```

## License
MIT
