"use client";

export default function CategoriesError({ reset }: { error: Error; reset: () => void }) {
  return <main className="unavailable-page"><h1>Categories could not load</h1><p>Please try again.</p><button type="button" onClick={reset}>Try again</button></main>;
}
