import { createSupabaseServerClient } from '@/lib/supabase/server';

/** Right of access: my own data as a JSON file. The database builds it from my rows only and audits it. */
export async function GET() {
  const supabase = await createSupabaseServerClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) return new Response('Unauthorized', { status: 401 });
  const { data, error } = await supabase.rpc('my_data_export');
  if (error) {
    console.error(`[privacy] export failed: ${error.code}`);
    return new Response('Error', { status: 500 });
  }
  return new Response(JSON.stringify(data, null, 2), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': 'attachment; filename="mes-donnees-sporting-connect.json"',
      'Cache-Control': 'no-store',
    },
  });
}
