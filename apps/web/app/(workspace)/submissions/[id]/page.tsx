import { SubmissionPage } from '@/features/submissions';
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string | string[] }>;
}) {
  const [{ id }, { tab }] = await Promise.all([params, searchParams]);
  const showGrade = tab === 'grade';
  return <SubmissionPage key={id + (showGrade ? '-grade' : '')} id={id} showGrade={showGrade} />;
}
