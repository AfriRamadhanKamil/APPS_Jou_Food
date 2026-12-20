import { StateBoundary } from "../components/StateBoundary";

export function PlaceholderPage({ title, description }: { title: string; description: string }) {
  return (
    <section>
      <h1 className="text-2xl font-bold text-slate-900">{title}</h1>
      <div className="mt-6">
        <StateBoundary loading={false} empty={true} error={null} onRetry={() => undefined} emptyTitle={description} />
      </div>
    </section>
  );
}
