export interface UserData {
  id: number;
  username: string;
  email: string;
  role: "admin" | "user";
  company_id: number;
  created_at: string;
}

export interface CompanyData {
  id: number;
  name: string;
  address: string;
  city: string;
  phone_number: string;
  logo: string | null;
  license_no: string;
  status: "active" | "inactive";
  financial_year_start: string;
  financial_year_end: string;
}

export interface ChartData {
  name: string;
  uv: number;
  pv: number;
}

export interface ProjectData {
  name: string;
  logo: string;
  members: string[];
  budget: string;
  progression: number;
}

export interface GoldSilverChartData {
  name: string;
  gold: number;
  silver: number;
}

export interface GoldSilverRate {
  id: number;
  date: string;
  gold_rate_per_gram: number;
  silver_rate_per_gram: number;
  company_id: number;
  created_by: number;
  created_at: string;
}

export interface Area {
  id: number;
  name: string;
  company_id: number;
  status: "active" | "inactive";
  created_at: string;
}

export interface Customer {
  id: number;
  name: string;
  address: string;
  city: string;
  area_id: number;
  phone: string;
  id_proof_type: string;
  id_image: string | null;
  status: "active" | "inactive";
  company_id: number;
  created_by: number;
  created_at: string;
  acc_code: string;
}

export interface Account {
  account_id: number;
  account_name: string;
  account_code: string;
  parent_id: number | null;
  account_type: "Asset" | "Liability" | "Income" | "Expense" | "Equity";
  group_name: string;
  is_active: boolean;
  company_id: number;
}

export interface JewellType {
  id: number;
  type_name: string;
  status: "active" | "inactive";
  created_at: string;
}

export interface JewellRate {
  id: number;
  date: string;
  jewell_type_id: number;
  rate: number;
  created_by: number;
  created_at: string;
}

export interface Scheme {
  id: number;
  jewell_category: string;
  jewell_type_id: number;
  scheme_name: string;
  prefix: string;
  interest_rate_monthly: number;
  duration: number; // in months
  loan_allowed_percent: number;
  slippage_percent: number;
  status: "active" | "inactive";
  acc_code: string;
  company_id: number;
  created_at: string;
}

export interface JewellDesign {
  id: number;
  design_name: string;
  status: "active" | "inactive";
  created_at: string;
}

export interface JewellCondition {
  id: number;
  condition: string;
  status: "active" | "inactive";
  created_at: string;
}

export interface Pledge {
  customer_id: number;
  scheme_id: number;
  pledge_date: string;
  due_date: string;
  item_count: number;
  gross_weight: number;
  net_weight: number;
  document_charges: number;
  first_month_interest: number;
  total_loan_amount: number;
  final_amount: number;
  status: "active" | "inactive";
  is_move_to_bank: boolean;
  remarks: string;
  company_id: number;
  pledge_id: number;
  pledge_no: string;
  created_at: string;
  created_by: number;
}

export interface PledgeItem {
  pledge_id: number;
  jewell_design_id: number;
  jewell_condition: string;
  gross_weight: number;
  net_weight: number;
  image: string;
  net_value: number;
  remarks: string;
  pledge_item_id: number;
  created_at: string;
  // Optional fields for UI purposes
  jewell_design_name?: string;
  id?: string; // temp client-side id for forms
  imageFile?: File | null; // For upload
  imagePreview?: string | null; // For UI
  // Fields used in CreatePledge component
  jewell_condition_id?: number; // Alternative to jewell_condition string
  weight?: number; // Alternative field name for gross_weight
  valuation?: number; // Alternative field name for net_value
  rate?: number; // Rate used for calculations
}

// ===== PLEDGE PAYMENT INTERFACES =====

export type PaymentType = "Interest Payment" | "Partial Payment" | "Full Close";

export interface PledgePaymentDetails {
  // API Response fields from GET /pledges/{pledge_id}
  customer_id: number;
  scheme_id: number;
  pledge_date: string;
  due_date: string;
  item_count: number;
  gross_weight: number;
  net_weight: number;
  document_charges: number;
  first_month_interest: number;
  total_loan_amount: number;
  final_amount: number;
  status: "active" | "inactive";
  is_move_to_bank: boolean;
  remarks: string;
  company_id: number;
  pledge_id: number;
  pledge_no: string;
  created_at: string;
  created_by: number;

  // Computed fields for backward compatibility
  id?: number; // Will map to pledge_id
  principal_amount?: number; // Will map to total_loan_amount
  start_date?: string; // Will map to pledge_date
  maturity_date?: string; // Will map to due_date
  interest_rate?: number;
  remaining_principal?: number;
  balance_amount?: number; // Will map to final_amount
  customer_name?: string;
  pledge_amount?: number;
  loan_amount?: number;
  interest_amount?: number;
}

export interface PaymentFormData {
  customer_id: number | null;
  pledge_id: number | null;
  payment_type: PaymentType | null;
  payment_date: string;
  amount: number | null;
  interest_amount: number;
  principal_amount: number;
  total_balance_amount: number;
  paid_amount: number | null;
  penalty_amount: number;
  discount_amount: number;
  final_paid_amount: number;
  payment_method: "cash" | "bank" | "online" | null;
  bank_reference: string;
  remarks: string;
}

export interface PaymentSubmission {
  pledge_id: number;
  payment_type: string;
  paid_amount: number;
  balance_amount: number;
  remarks?: string;
}

export interface PaymentValidationError {
  customer_id?: string;
  pledge_id?: string;
  payment_type?: string;
  payment_date?: string;
  payment_method?: string;
  bank_reference?: string;
  paid_amount?: string;
  general?: string;
}

// Payment History Interface - API Response from GET /pledges/{pledge_id}/payments
export interface PaymentHistory {
  payment_id: number;
  pledge_id: number;
  payment_date: string;
  payment_type: string;
  amount: number;
  interest_amount: number;
  principal_amount: number;
  penalty_amount: number;
  payment_method: string;
  bank_reference: string;
  receipt_no: string;
  remarks: string;
  balance_amount: number;
  created_at: string;
  created_by: number;
  company_id: number;
}

// Payment Summary Interface - For calculating interest and payment breakdowns
export interface PaymentSummary {
  totalLoan: number;
  totalInterest: number;
  totalPaid: number;
  interestPaid: number;
  principalPaid: number;
  remainingPrincipal: number;
  remainingInterest: number;
  firstMonthInterest: number;
  subsequentInterestPaid: number;
  additionalInterest: number;
  daysSincePledgeStart: number;
  monthsElapsed: number;
  isFirstMonthComplete: boolean;
}
