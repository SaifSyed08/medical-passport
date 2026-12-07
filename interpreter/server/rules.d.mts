type ContextItem = {
  id: string;
  level: "alert" | "relevant";
  title: string;
  detail: string;
  why: string;
};

export function contextByRules(input: {
  record: unknown;
  text: string;
  speaker: string;
  doctorLang: string;
}): ContextItem[];

export function localizeContextItems(items: ContextItem[], record: unknown, local: string): ContextItem[];
