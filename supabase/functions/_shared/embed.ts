// deno-lint-ignore no-explicit-any
declare const Supabase: any;

const session = new Supabase.ai.Session("gte-small");

export async function embed(text: string): Promise<number[]> {
  return await session.run(text.slice(0, 2000), { mean_pool: true, normalize: true });
}
