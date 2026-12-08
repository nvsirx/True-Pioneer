import { Suspense } from "react";
import TaskWork from "./TaskWork";

async function TaskWorkLoader({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <TaskWork id={id} />;
}

// Server component: resolves the route param inside a Suspense boundary
// (required by Next 16 Cache Components prerendering) and hands the id
// to the client work screen.
export default function TaskWorkPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-zinc-950">
          <p className="animate-pulse text-zinc-400">Loading task...</p>
        </main>
      }
    >
      <TaskWorkLoader params={params} />
    </Suspense>
  );
}
