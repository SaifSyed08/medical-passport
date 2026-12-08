type ContextItem = {
  id: string;
  level: "alert" | "relevant";
  title: string;
  detail: string;
  why: string;
};

export function localizeContextItems(items: ContextItem[], record: unknown, local: string, limit?: number): ContextItem[];
