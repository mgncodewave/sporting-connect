import writeXlsxFile from 'write-excel-file/node';
import { IMPORT_TEMPLATE_HEADERS, t, toCsv } from '@sc/shared';
import { audit } from '@/lib/forms';
import { getOrgContext } from '@/lib/org/context';

interface ExportRow {
  member_number: string;
  last_name: string;
  first_name: string;
  gender: string | null;
  birth_date: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  member_type: string;
  status: string;
  joined_on: string;
  member_guardians: { full_name: string; relationship: string; phone: string; email: string | null }[];
}

const PAGE = 1000; // PostgREST max rows per request
const MAX = 20000;

/** JJ/MM/AAAA, re-importable as is. */
const dmy = (iso: string | null) => (iso ? iso.split('-').reverse().join('/') : '');

/** M03-01: export of the member list (CSV or Excel), same columns as the import template. Audited. */
export async function GET(request: Request, { params }: RouteContext<'/app/[orgId]/members/export'>) {
  const { orgId } = await params;
  const { supabase, org, can } = await getOrgContext(orgId);
  if (!can('members.read')) return new Response(null, { status: 403 });
  const format = new URL(request.url).searchParams.get('format') === 'xlsx' ? 'xlsx' : 'csv';

  const rows: ExportRow[] = [];
  for (let from = 0; from < MAX; from += PAGE) {
    const { data, error } = await supabase
      .from('members')
      .select(
        'member_number, last_name, first_name, gender, birth_date, phone, email, address, member_type, status, joined_on, member_guardians!member_guardians_member_id_organization_id_fkey(full_name, relationship, phone, email)',
      )
      .eq('organization_id', org.id)
      .order('member_number')
      .range(from, from + PAGE - 1)
      .returns<ExportRow[]>();
    if (error) {
      console.error(`[db] members export failed: ${error.code}`);
      return new Response(null, { status: 500 });
    }
    rows.push(...data);
    if (data.length < PAGE) break;
  }
  await audit(supabase, `member.export_${format}`, org.id);

  const header = [t('member.number'), ...IMPORT_TEMPLATE_HEADERS, t('member.status')];
  const table = rows.map((m) => {
    const g = m.member_guardians[0];
    return [
      m.member_number,
      m.last_name,
      m.first_name,
      m.gender ? t(`gender.${m.gender}`) : '',
      dmy(m.birth_date),
      m.phone ?? '',
      m.email ?? '',
      m.address ?? '',
      t(`memberType.${m.member_type}`),
      dmy(m.joined_on),
      g?.full_name ?? '',
      g?.relationship ?? '',
      g?.phone ?? '',
      g?.email ?? '',
      t(`memberStatus.${m.status}`),
    ];
  });

  const name = `membres-${new Date().toISOString().slice(0, 10)}`;
  const common = {
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  };
  if (format === 'csv') {
    return new Response(toCsv([header, ...table]), {
      headers: {
        ...common,
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${name}.csv"`,
      },
    });
  }
  const buffer = await writeXlsxFile(
    [header, ...table].map((r) => r.map((value) => ({ value, type: String }))),
  ).toBuffer();
  return new Response(new Uint8Array(buffer), {
    headers: {
      ...common,
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="${name}.xlsx"`,
    },
  });
}
