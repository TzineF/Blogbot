import { Eyebrow } from "@/components/agent/eyebrow";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { PlanItem } from "@/lib/agent-data";

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border bg-secondary px-3.5 py-3">
      <p className="text-[11px] text-muted-foreground">{label}</p>
      <p className="mt-0.5 font-semibold tabular-nums">{value}</p>
    </div>
  );
}

export function PlanCard({ plan }: { plan: PlanItem[] }) {
  const total = plan.reduce((sum, item) => sum + item.words, 0);

  return (
    <Card>
      <CardHeader>
        <div>
          <Eyebrow>Strategy</Eyebrow>
          <CardTitle className="mt-1">Article plan</CardTitle>
        </div>
      </CardHeader>
      <CardContent>
        <div className="mb-3.5 grid gap-2.5 min-[480px]:grid-cols-3">
          <Tile label="Audience" value="Developers" />
          <Tile label="Format" value="Explainer" />
          <Tile label="Length" value={total ? `${total.toLocaleString("en-US")} words` : "Not set"} />
        </div>

        {plan.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-input px-3 py-8 text-center text-muted-foreground">
            The plan appears here once the agent has finished its research.
          </div>
        ) : (
          <ol className="flex flex-col gap-2.5">
            {plan.map((item, i) => (
              <li
                key={item.title}
                style={{ animationDelay: `${i * 70}ms` }}
                className="grid animate-rise grid-cols-[36px_minmax(0,1fr)] gap-3.5 rounded-2xl border bg-secondary p-3.5"
              >
                <span className="grid size-9 place-items-center rounded-[10px] bg-primary/15 font-mono text-xs text-primary">
                  0{i + 1}
                </span>
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold">{item.title}</h3>
                  <p className="mb-2 mt-0.5 text-[12.5px] text-muted-foreground">
                    {item.description}
                  </p>
                  <Badge variant="muted" className="px-2 py-0.5 text-[11px] font-normal tabular-nums">
                    {item.words} words
                  </Badge>
                </div>
              </li>
            ))}
          </ol>
        )}
      </CardContent>
    </Card>
  );
}
