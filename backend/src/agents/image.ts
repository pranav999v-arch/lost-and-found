import OpenAI from 'openai';

export async function analyseImage(imageUrl?: string, description = '') {
  if (!process.env.OPENAI_API_KEY) {
    return { mode: 'development-fallback', description: description.slice(0, 500), category: null, colours: [] };
  }
  const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  const content: OpenAI.Chat.Completions.ChatCompletionContentPart[] = [{ type: 'text', text: 'Return a concise JSON object with category, colours, and visibleCharacteristics.' }];
  if (imageUrl) content.push({ type: 'image_url', image_url: { url: imageUrl } });
  const result = await openai.chat.completions.create({ model: process.env.OPENAI_MODEL || 'gpt-4o-mini', messages: [{ role: 'user', content }], response_format: { type: 'json_object' } });
  try { return { mode: 'openai-vision', ...JSON.parse(result.choices[0]?.message?.content || '{}') }; }
  catch { return { mode: 'openai-vision', category: null, colours: [], visibleCharacteristics: [] }; }
}
