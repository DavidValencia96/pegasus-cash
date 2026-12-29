export interface UserProfile {
  id: string;
  email: string;
  full_name: string | null;
  role: string;
  whatsapp_phone: string | null;
  whatsapp_verified: boolean | number;
  currency: "COP" | "USD";
  is_email_verified: boolean | number;
  created_at: string;
}

export interface LoginHistoryItem {
  id: number;
  ip_address: string;
  device_info: string | null;
  location: string | null;
  user_agent: string | null;
  status: "Exitoso" | "Fallido";
  created_at: string;
}