import { NextResponse } from 'next/server';
import { uuidSchema } from '@sc/shared';
import { receiptPdf } from '@/lib/finances/receipt';
import { audit } from '@/lib/forms';
import { getOrgContext } from '@/lib/org/context';

interface PaymentRow {
  id: string;
  member_fee_id: string;
  amount: number;
  method: string;
  provider_ref: string | null;
  paid_at: string;
  receipt_number: string;
  member_fees: {
    amount_due: number;
    amount_paid: number;
    members: { first_name: string; last_name: string; member_number: string } | null;
    fee_plans: { name: string; seasons: { label: string } | null } | null;
  } | null;
}

/** M06-05: receipt PDF, generated on demand from the stored payment (RLS decides who may read it). */
export async function GET(_req: Request, ctx: RouteContext<'/app/[orgId]/finance/receipts/[paymentId]'>) {
  const { orgId, paymentId } = await ctx.params;
  if (!uuidSchema.safeParse(paymentId).success) return new NextResponse(null, { status: 404 });
  const { supabase, org } = await getOrgContext(orgId);
  const { data: p, error } = await supabase
    .from('payments')
    .select(
      'id, member_fee_id, amount, method, provider_ref, paid_at, receipt_number, member_fees(amount_due, amount_paid, members(first_name, last_name, member_number), fee_plans(name, seasons(label)))',
    )
    .eq('id', paymentId)
    .eq('organization_id', org.id)
    .maybeSingle<PaymentRow>();
  if (error) {
    console.error(`[db] receipt failed: ${error.code}`);
    return new NextResponse(null, { status: 500 });
  }
  if (!p?.member_fees) return new NextResponse(null, { status: 404 });

  // "Left to pay" as of this payment: later payments are not counted.
  const { data: later } = await supabase
    .from('payments')
    .select('amount, receipt_number')
    .eq('member_fee_id', p.member_fee_id)
    .gt('receipt_number', p.receipt_number);
  const laterSum = (later ?? []).reduce((s, x) => s + Number(x.amount), 0);
  const f = p.member_fees;
  const { data: o } = await supabase
    .from('organizations')
    .select('address, phone, email, registration_number')
    .eq('id', org.id)
    .single();

  const bytes = receiptPdf({
    org: {
      name: org.name,
      address: o?.address ?? null,
      phone: o?.phone ?? null,
      email: o?.email ?? null,
      registration: o?.registration_number ?? null,
    },
    locale: org.locale,
    currency: org.currency_code,
    timezone: org.timezone,
    number: p.receipt_number,
    paidAt: p.paid_at,
    member: { name: `${f.members?.last_name} ${f.members?.first_name}`, number: f.members?.member_number ?? '' },
    plan: { name: f.fee_plans?.name ?? '', season: f.fee_plans?.seasons?.label ?? null },
    amount: Number(p.amount),
    method: p.method,
    providerRef: p.provider_ref,
    remaining: Number(f.amount_due) - Number(f.amount_paid) + laterSum,
  });
  await audit(supabase, 'receipt.download', org.id);
  return new NextResponse(Buffer.from(bytes), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="receipt-${p.receipt_number}.pdf"`,
      'Cache-Control': 'private, no-store',
    },
  });
}
