"use client";
import { useState } from "react";
import Attack from "./Attack";
import Counter from "./Counter";
import Why from "./Why";
import type { Result } from "./lib/types.ts";
import { recorded, usePython } from "./usePython.ts";

export default function Demo({ files, week }: { files: Record<string, string>; week: string }) {
  const python = usePython(files);
  const [result, setResult] = useState<Result>(() => recorded(["twice"]));
  return (
    <>
      <Counter python={python} onResult={setResult} />
      <Why result={result} python={python} />
      <Attack python={python} file={week} />
    </>
  );
}
