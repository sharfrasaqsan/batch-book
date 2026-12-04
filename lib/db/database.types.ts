export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export interface Database {
  public: {
    Tables: {
      colleges: {
        Row: {
          id: string;
          name: string;
          slug: string;
          timezone: string;
          address: string;
          phone: string;
          email: string;
          logo_path: string | null;
          status: "active" | "suspended";
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["colleges"]["Row"]> & {
          name: string;
          slug: string;
        };
        Update: Partial<Database["public"]["Tables"]["colleges"]["Row"]>;
      };
      academic_years: {
        Row: {
          id: string;
          college_id: string;
          label: string;
          is_active: boolean;
          finished: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["academic_years"]["Row"]> & {
          college_id: string;
          label: string;
        };
        Update: Partial<Database["public"]["Tables"]["academic_years"]["Row"]>;
      };
      grades: {
        Row: {
          id: string;
          college_id: string;
          number: number;
          name: string;
          hidden: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["grades"]["Row"]> & {
          college_id: string;
          number: number;
          name: string;
        };
        Update: Partial<Database["public"]["Tables"]["grades"]["Row"]>;
      };
      subjects: {
        Row: {
          id: string;
          college_id: string;
          name: string;
          hidden: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["subjects"]["Row"]> & {
          college_id: string;
          name: string;
        };
        Update: Partial<Database["public"]["Tables"]["subjects"]["Row"]>;
      };
      teachers: {
        Row: {
          id: string;
          college_id: string;
          user_id: string | null;
          full_name: string;
          email: string;
          phone: string;
          bio: string;
          photo_path: string | null;
          active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["teachers"]["Row"]> & {
          college_id: string;
          full_name: string;
          email: string;
        };
        Update: Partial<Database["public"]["Tables"]["teachers"]["Row"]>;
      };
      students: {
        Row: {
          id: string;
          college_id: string;
          full_name: string;
          school: string;
          address: string;
          guardian_name: string;
          guardian_phone: string;
          phone: string | null;
          joined_at: string;
          admission_amount: number;
          admission_status: "unpaid" | "paid" | "not_applicable";
          admission_method: "cash" | "bank" | null;
          admission_paid_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["students"]["Row"]> & {
          college_id: string;
          full_name: string;
          guardian_name: string;
          guardian_phone: string;
        };
        Update: Partial<Database["public"]["Tables"]["students"]["Row"]>;
      };
      student_years: {
        Row: {
          id: string;
          college_id: string;
          year_id: string;
          student_id: string;
          grade_id: string;
          status: "active" | "finished";
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["student_years"]["Row"]> & {
          college_id: string;
          year_id: string;
          student_id: string;
          grade_id: string;
        };
        Update: Partial<Database["public"]["Tables"]["student_years"]["Row"]>;
      };
      classes: {
        Row: {
          id: string;
          college_id: string;
          year_id: string;
          grade_id: string;
          subject_id: string;
          teacher_id: string;
          name: string;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["classes"]["Row"]> & {
          college_id: string;
          year_id: string;
          grade_id: string;
          subject_id: string;
          teacher_id: string;
          name: string;
        };
        Update: Partial<Database["public"]["Tables"]["classes"]["Row"]>;
      };
      class_terms: {
        Row: {
          id: string;
          college_id: string;
          class_id: string;
          effective_from: string;
          monthly_fee: number;
          teacher_share: number;
          required_sessions: number;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["class_terms"]["Row"]> & {
          college_id: string;
          class_id: string;
          effective_from: string;
          monthly_fee: number;
          teacher_share: number;
        };
        Update: Partial<Database["public"]["Tables"]["class_terms"]["Row"]>;
      };
      enrolments: {
        Row: {
          id: string;
          college_id: string;
          class_id: string;
          student_id: string;
          joined_month: string;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["enrolments"]["Row"]> & {
          college_id: string;
          class_id: string;
          student_id: string;
          joined_month: string;
        };
        Update: Partial<Database["public"]["Tables"]["enrolments"]["Row"]>;
      };
    };
  };
}
