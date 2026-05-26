export type ProjectStatus = 'won' | 'lost' | 'pending';

export interface Project {
  id: string;
  project_name: string;
  client_name: string | null;
  quotation_date: string | null;
  status: ProjectStatus;
  total_quoted_amount: number;
  total_cost_amount: number;
  competitor_amount: number | null;
  profit_loss: number;
  margin_percent: number;
  notes: string | null;
  source_file: string | null;
  created_at: string;
}

export interface QuotationItem {
  id: string;
  project_id: string;
  item_description: string;
  unit: string | null;
  quantity: number;
  supply_rate: number;
  erection_rate: number;
  total_rate: number;
  supply_amount: number;
  erection_amount: number;
  total_amount: number;
  item_category: string | null;
  section_code: string | null;
  sl_no: string | null;
}

export interface RateRow {
  id: string;
  item_description: string;
  normalized_item_description: string;
  unit: string | null;
  avg_supply_rate: number;
  avg_erection_rate: number;
  min_supply_rate: number;
  max_supply_rate: number;
  min_erection_rate: number;
  max_erection_rate: number;
  last_supply_rate: number;
  last_erection_rate: number;
  usage_count: number;
  last_used_date: string | null;
  item_category: string | null;
  last_project_id: string | null;
  updated_at: string;
}

export interface MatchResult {
  similarity_score: number;
  rate: RateRow;
}

export type Confidence = 'high' | 'medium' | 'low' | 'none';

export function classifyConfidence(score: number | null | undefined): Confidence {
  if (score == null) return 'none';
  if (score >= 0.7) return 'high';
  if (score >= 0.4) return 'medium';
  if (score > 0) return 'low';
  return 'none';
}
