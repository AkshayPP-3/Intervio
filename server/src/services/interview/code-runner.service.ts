import appError from "../../utils/appError.js";

export type RunnerLanguage =
  | "javascript"
  | "typescript"
  | "python"
  | "c"
  | "java"
  | "cpp"
  | "csharp"
  | "go"
  | "rust";

const LANGUAGE_IDS: Record<RunnerLanguage, number> = {
  javascript: 102,
  typescript: 101,
  python: 100,
  c: 103,
  java: 91,
  cpp: 105,
  csharp: 51,
  go: 107,
  rust: 108,
};

const LANGUAGE_NAMES: Record<RunnerLanguage, string> = {
  javascript: "JavaScript",
  typescript: "TypeScript",
  python: "Python",
  c: "C",
  java: "Java",
  cpp: "C++",
  csharp: "C#",
  go: "Go",
  rust: "Rust",
};

const LANGUAGE_SIGNATURES: Array<{
  language: RunnerLanguage;
  strong: RegExp[];
  weak: RegExp[];
}> = [
  {
    language: "cpp",
    strong: [
      /\busing\s+namespace\s+std\b/,
      /#include\s*<bits\/stdc\+\+\.h>/,
      /#include\s*<(?:iostream|vector|unordered_map|unordered_set|algorithm|queue|stack|deque|utility)>/,
      /\bstd::(?:cout|cin|vector|string|map|unordered_map|sort|endl)\b/,
      /\b(?:cout\s*<<|cin\s*>>)/,
    ],
    weak: [
      /\b(?:vector|unordered_map|unordered_set|priority_queue|pair)\s*</,
      /\bint\s+main\s*\(/,
    ],
  },
  {
    language: "c",
    strong: [
      /#include\s*<(?:stdio|stdlib|string|math)\.h>/,
      /\b(?:printf|scanf)\s*\(/,
    ],
    weak: [/\bint\s+main\s*\(\s*(?:void)?\s*\)/],
  },
  {
    language: "java",
    strong: [
      /\bpublic\s+static\s+void\s+main\s*\(/,
      /\bSystem\.out\.(?:print|println|printf)\s*\(/,
      /\bimport\s+java\.(?:util|io|lang)\./,
    ],
    weak: [
      /\bpublic\s+class\s+\w+/,
      /\bScanner\s+\w+\s*=\s*new\s+Scanner\b/,
    ],
  },
  {
    language: "csharp",
    strong: [
      /\busing\s+System\s*;/,
      /\bConsole\.(?:WriteLine|Write|ReadLine|Read)\b/,
    ],
    weak: [/\bstatic\s+void\s+Main\s*\(/, /\bnamespace\s+\w+/],
  },
  {
    language: "go",
    strong: [
      /\bpackage\s+main\b/,
      /\bfmt\.(?:Print|Println|Printf|Scan|Scanf)\s*\(/,
    ],
    weak: [/\bfunc\s+main\s*\(/, /\bimport\s*\(/],
  },
  {
    language: "rust",
    strong: [
      /\bfn\s+main\s*\(\s*\)\s*\{/,
      /\bprintln!\s*\(/,
      /\buse\s+std::/,
    ],
    weak: [/\blet\s+mut\s+\w+/, /\bio::stdin\(\)/],
  },
  {
    language: "typescript",
    strong: [
      /\binterface\s+[A-Z]\w*\s*\{/,
      /\btype\s+[A-Z]\w*\s*=/,
      /:\s*(?:string|number|boolean|unknown|never|Record<)/,
      /\bimport\s+\*\s+as\s+\w+\s+from\s+['"]node:/,
    ],
    weak: [/\bconsole\.log\s*\(/, /\b(?:const|let)\s+\w+\s*=/],
  },
  {
    language: "javascript",
    strong: [
      /\brequire\s*\(\s*['"]fs['"]\s*\)/,
      /\bconsole\.log\s*\(/,
      /\bmodule\.exports\b/,
    ],
    weak: [/\b(?:const|let)\s+\w+\s*=/, /\bfunction\s+\w+\s*\([^)]*\)\s*\{/],
  },
  {
    language: "python",
    strong: [
      /\bdef\s+\w+\s*\([^)]*\)\s*(?:->\s*[^:]+)?:/,
      /\bimport\s+sys\b/,
      /\bfrom\s+\w+(?:\.\w+)*\s+import\b/,
      /\bif\s+__name__\s*==\s*["']__main__["']\s*:/,
      /\belif\b[^:]*:/,
    ],
    weak: [/\bprint\s*\(/, /\bsys\.stdin\b/],
  },
];

export function detectCodeLanguage(code: string): RunnerLanguage | null {
  let bestLanguage: RunnerLanguage | null = null;
  let bestScore = 0;
  let secondScore = 0;

  for (const sig of LANGUAGE_SIGNATURES) {
    const strongHits = sig.strong.filter((p) => p.test(code)).length;
    const weakHits = sig.weak.filter((p) => p.test(code)).length;
    const score = strongHits * 3 + weakHits;
    if (score > bestScore) {
      secondScore = bestScore;
      bestScore = score;
      bestLanguage = sig.language;
    } else if (score > secondScore) {
      secondScore = score;
    }
  }

  // Require at least one strong signature (3+ points) or two weak signatures, and avoid ties.
  if (bestScore < 2 || bestScore === secondScore) return null;
  return bestLanguage;
}

export function isLanguageCompatible(selected: RunnerLanguage, detected: RunnerLanguage | null): boolean {
  if (!detected || detected === selected) return true;
  if (selected === "cpp" && detected === "c") return true;
  if (selected === "typescript" && detected === "javascript") return true;
  return false;
}

export type SandboxExecution = {
  passed: boolean;
  statusId: number;
  status: string;
  stdout: string;
  diagnostic: string | null;
  hasExecutionError: boolean;
};

type Judge0Response = {
  stdout?: string | null;
  stderr?: string | null;
  compile_output?: string | null;
  message?: string | null;
  status?: { id?: number; description?: string };
};

const truncate = (value: string | null | undefined, max: number) => value?.slice(0, max) ?? "";

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function executeSandboxedCode(input: {
  language: RunnerLanguage;
  code: string;
  stdin: string;
  expectedOutput?: string;
}): Promise<SandboxExecution> {
  const baseUrl = (process.env.JUDGE0_API_URL ?? "https://ce.judge0.com").replace(/\/+$/, "");
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (process.env.JUDGE0_API_KEY) headers["X-Auth-Token"] = process.env.JUDGE0_API_KEY;

  const payload: Record<string, unknown> = {
    source_code: input.code,
    language_id: LANGUAGE_IDS[input.language],
    stdin: input.stdin,
    cpu_time_limit: 2,
    cpu_extra_time: 1,
    wall_time_limit: 8,
    memory_limit: 128000,
    max_file_size: 1024,
    enable_network: false,
  };
  if (input.expectedOutput !== undefined) {
    payload.expected_output = input.expectedOutput;
  }

  let response: Response | null = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      response = await fetch(`${baseUrl}/submissions?base64_encoded=false&wait=true`, {
        method: "POST",
        headers,
        signal: AbortSignal.timeout(20_000),
        body: JSON.stringify(payload),
      });
    } catch {
      if (attempt === 0) {
        await sleep(500);
        continue;
      }
      throw new appError("The code runner is temporarily unavailable. Please try again.", 503);
    }

    if (response.status === 429 || response.status >= 500) {
      if (attempt === 0) {
        await sleep(700);
        continue;
      }
    }
    break;
  }

  if (!response || !response.ok) {
    throw new appError("The code runner could not process this submission. Please try again.", 503);
  }

  let result: Judge0Response;
  try {
    result = (await response.json()) as Judge0Response;
  } catch {
    throw new appError("The code runner returned an invalid response.", 502);
  }

  const statusId = result.status?.id;
  if (typeof statusId !== "number" || !result.status?.description) {
    throw new appError("The code runner returned an incomplete result.", 502);
  }
  if (statusId === 13 || statusId === 1 || statusId === 2) {
    throw new appError("The code runner is busy. Please try again shortly.", 503);
  }

  const diagnostic = truncate(result.compile_output ?? result.stderr ?? result.message, 2500) || null;
  const hasExecutionError = statusId >= 5 && statusId !== 13;

  return {
    passed: statusId === 3,
    statusId,
    status: input.expectedOutput === undefined && statusId === 3 ? "Executed" : result.status.description,
    stdout: truncate(result.stdout, 4000),
    diagnostic,
    hasExecutionError,
  };
}

export const runnerLanguageName = (language: RunnerLanguage) => LANGUAGE_NAMES[language];
