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

const LANGUAGE_SIGNATURES: Array<{ language: RunnerLanguage; patterns: RegExp[] }> = [
  { language: "cpp", patterns: [/\busing\s+namespace\s+std\b/, /\bstd::/, /\bcout\s*<</, /\bcin\s*>>/, /#include\s*<iostream>/, /#include\s*<bits\/stdc\+\+\.h>/] },
  { language: "c", patterns: [/#include\s*<stdio\.h>/, /\bprintf\s*\(/, /\bscanf\s*\(/] },
  { language: "java", patterns: [/\bpublic\s+static\s+void\s+main\s*\(/, /\bSystem\.out\.(?:print|println)\s*\(/] },
  { language: "csharp", patterns: [/\busing\s+System\s*;/, /\bConsole\.(?:Write|Read)/] },
  { language: "go", patterns: [/\bpackage\s+main\b/, /\bfmt\.(?:Print|Scan)/] },
  { language: "rust", patterns: [/\bfn\s+main\s*\(/, /\bprintln!\s*\(/, /\buse\s+std::/] },
  { language: "typescript", patterns: [/\binterface\s+\w+/, /\btype\s+\w+\s*=/, /:\s*(?:string|number|boolean)\b/] },
  { language: "javascript", patterns: [/\bconsole\.log\s*\(/, /\brequire\s*\(/, /\b(?:const|let)\s+\w+\s*=/] },
  { language: "python", patterns: [/\bdef\s+\w+\s*\([^)]*\)\s*:/, /\bimport\s+sys\b/, /\bif\s+__name__\s*==\s*["']__main__["']/, /\bprint\s*\(/] },
];

export function detectCodeLanguage(code: string): RunnerLanguage | null {
  for (const signature of LANGUAGE_SIGNATURES) {
    const matches = signature.patterns.filter((pattern) => pattern.test(code)).length;
    const minimumMatches = ["cpp", "c", "typescript", "python"].includes(signature.language) ? 1 : 2;
    if (matches >= minimumMatches) {
      return signature.language;
    }
  }
  return null;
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

export async function executeSandboxedCode(input: {
  language: RunnerLanguage;
  code: string;
  stdin: string;
  expectedOutput: string;
}): Promise<SandboxExecution> {
  const baseUrl = (process.env.JUDGE0_API_URL ?? "https://ce.judge0.com").replace(/\/+$/, "");
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (process.env.JUDGE0_API_KEY) headers["X-Auth-Token"] = process.env.JUDGE0_API_KEY;

  let response: Response;
  try {
    response = await fetch(`${baseUrl}/submissions?base64_encoded=false&wait=true`, {
      method: "POST",
      headers,
      signal: AbortSignal.timeout(20_000),
      body: JSON.stringify({
        source_code: input.code,
        language_id: LANGUAGE_IDS[input.language],
        stdin: input.stdin,
        expected_output: input.expectedOutput,
        cpu_time_limit: 2,
        cpu_extra_time: 1,
        wall_time_limit: 8,
        memory_limit: 128000,
        max_file_size: 1024,
        enable_network: false,
      }),
    });
  } catch {
    throw new appError("The secure code runner is temporarily unavailable. Please try again.", 503);
  }

  if (!response.ok) {
    throw new appError("The secure code runner could not process this submission. Please try again.", 503);
  }

  let result: Judge0Response;
  try {
    result = (await response.json()) as Judge0Response;
  } catch {
    throw new appError("The secure code runner returned an invalid response.", 502);
  }

  const statusId = result.status?.id;
  if (typeof statusId !== "number" || !result.status?.description) {
    throw new appError("The secure code runner returned an incomplete result.", 502);
  }
  if (statusId === 13 || statusId === 1 || statusId === 2) {
    throw new appError("The secure code runner is busy. Please try again shortly.", 503);
  }

  const diagnostic = truncate(result.compile_output ?? result.stderr ?? result.message, 2500) || null;
  const hasExecutionError = statusId >= 5 && statusId !== 13;

  return {
    passed: statusId === 3,
    statusId,
    status: result.status.description,
    stdout: truncate(result.stdout, 4000),
    diagnostic,
    hasExecutionError,
  };
}

export const runnerLanguageName = (language: RunnerLanguage) => LANGUAGE_NAMES[language];