import writeXlsxFile from 'write-excel-file/node';
import { IMPORT_TEMPLATE_HEADERS } from '@sc/shared';
import { getOrgContext } from '@/lib/org/context';

/** Empty import template (headers only: no sample row that could be imported by mistake). */
export async function GET(_request: Request, { params }: RouteContext<'/app/[orgId]/members/template'>) {
  const { orgId } = await params;
  const { can } = await getOrgContext(orgId);
  if (!can('members.write')) return new Response(null, { status: 403 });
  const buffer = await writeXlsxFile(
    [IMPORT_TEMPLATE_HEADERS.map((value) => ({ value, type: String, fontWeight: 'bold' as const }))],
    {
      columns: IMPORT_TEMPLATE_HEADERS.map(() => ({ width: 20 })),
    },
  ).toBuffer();
  return new Response(new Uint8Array(buffer), {
    headers: {
      'Cache-Control': 'no-store',
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': 'attachment; filename="modele-import-membres.xlsx"',
    },
  });
}
