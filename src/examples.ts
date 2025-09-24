// src/examples.ts
import { AIDataParser } from './index';

export async function runExamples() {
  const parser = new AIDataParser({
    provider: "openai",
    model: "gpt-4o-mini"
  });

  /**
   * Example 1: Parse messy text into a user profile
   */
  const userSchema = {
    name: "string",
    email: "string",
    age: "number",
    location: "string",
    interests: ["string"] // clearer schema definition
  };

  const messyUserData = `
    Hi my name is John Smith, I'm 25 years old and live in New York.
    My email is john.smith@email.com.
    I love hiking, photography, and cooking.
  `;

  try {
    const parsedUser = await parser.parseToSchema(messyUserData, userSchema);
    console.log('✅ Parsed user data:', parsedUser);
  } catch (error) {
    console.error('❌ Failed to parse user data:', error);
  }

  /**
   * Example 2: Parse CSV-like data into structured product list
   */
  const productSchema = {
    products: [{
      id: "string",
      name: "string",
      price: "number",
      category: "string",
      inStock: "boolean"
    }]
  };

  const csvData = `
    id,name,price,category,stock
    1,Laptop,999.99,Electronics,yes
    2,Book,19.99,Education,no
    3,Coffee Mug,12.50,Kitchen,yes
  `;

  try {
    const parsedProducts = await parser.parseToSchema(csvData, productSchema);
    console.log('✅ Parsed products:', parsedProducts);
  } catch (error) {
    console.error('❌ Failed to parse products:', error);
  }
}

// Run directly if this file is executed
if (require.main === module) {
  runExamples().catch((err) => console.error('Unexpected error:', err));
}
