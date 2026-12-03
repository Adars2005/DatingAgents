export interface ProfileAnalysis {
  summary: string;
  needs: string[];
  hobbies: string[];
  interests: string[];
  qualities: string[];
  dealbreakers: string[];
}

export interface Person {
  id: string;
  name: string;
  headline: string;
  location: string;
  hue: number;
  linkedinUrl?: string;
  instagramUrl?: string;
  linkedinText?: string;
  instagramText?: string;
  analyzed: boolean;
  analysis?: ProfileAnalysis;
  createdAt: string;
}

export interface DateMessage {
  from: "agentA" | "agentB" | "system";
  author: string;
  text: string;
  at: string;
}

export interface DateSession {
  aId: string;
  bId: string;
  score: number;
  reason: string;
  messages: DateMessage[];
  updatedAt: string;
}

export interface Match {
  personId: string;
  personName: string;
  score: number;
  reason: string;
}
