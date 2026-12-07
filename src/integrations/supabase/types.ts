export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      app_settings: {
        Row: {
          key: string
          updated_at: string
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          value?: NonNullable<Json>
        }
        Update: {
          key?: string
          updated_at?: string
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      approval_steps: {
        Row: {
          approver_type: Database["public"]["Enums"]["approver_type"]
          created_at: string
          id: string
          request_type_id: string
          step_order: number
        }
        ComputedFields: never
        Insert: {
          approver_type: Database["public"]["Enums"]["approver_type"]
          created_at?: string
          id?: string
          request_type_id: string
          step_order: number
        }
        Update: {
          approver_type?: Database["public"]["Enums"]["approver_type"]
          created_at?: string
          id?: string
          request_type_id?: string
          step_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "approval_steps_request_type_id_fkey"
            columns: ["request_type_id"]
            isOneToOne: false
            referencedRelation: "request_types"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          custom_fields: Json | null
          email: string
          first_name: string | null
          id: string
          last_name: string | null
          manager_id: string | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          custom_fields?: Json | null
          email: string
          first_name?: string | null
          id?: string
          last_name?: string | null
          manager_id?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          custom_fields?: Json | null
          email?: string
          first_name?: string | null
          id?: string
          last_name?: string | null
          manager_id?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_manager_id_fkey"
            columns: ["manager_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      request_activity_log: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          details: Json | null
          id: string
          request_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          details?: Json | null
          id?: string
          request_id: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          details?: Json | null
          id?: string
          request_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "request_activity_log_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "request_activity_log_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "requests"
            referencedColumns: ["id"]
          },
        ]
      }
      request_approvals: {
        Row: {
          action: Database["public"]["Enums"]["approval_action"]
          approver_id: string
          comment: string | null
          created_at: string
          id: string
          request_id: string
          step_order: number
        }
        ComputedFields: never
        Insert: {
          action: Database["public"]["Enums"]["approval_action"]
          approver_id: string
          comment?: string | null
          created_at?: string
          id?: string
          request_id: string
          step_order: number
        }
        Update: {
          action?: Database["public"]["Enums"]["approval_action"]
          approver_id?: string
          comment?: string | null
          created_at?: string
          id?: string
          request_id?: string
          step_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "request_approvals_approver_id_fkey"
            columns: ["approver_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "request_approvals_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "requests"
            referencedColumns: ["id"]
          },
        ]
      }
      request_types: {
        Row: {
          category: string | null
          created_at: string
          description: string | null
          form_schema: Json | null
          id: string
          is_active: boolean
          name: string
          requires_dates: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          created_at?: string
          description?: string | null
          form_schema?: Json | null
          id?: string
          is_active?: boolean
          name: string
          requires_dates?: boolean
          updated_at?: string
        }
        Update: {
          category?: string | null
          created_at?: string
          description?: string | null
          form_schema?: Json | null
          id?: string
          is_active?: boolean
          name?: string
          requires_dates?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      requests: {
        Row: {
          created_at: string
          current_step: number
          description: string | null
          end_date: string | null
          form_data: Json | null
          id: string
          request_type_id: string
          start_date: string | null
          status: Database["public"]["Enums"]["request_status"]
          submitter_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          current_step?: number
          description?: string | null
          end_date?: string | null
          form_data?: Json | null
          id?: string
          request_type_id: string
          start_date?: string | null
          status?: Database["public"]["Enums"]["request_status"]
          submitter_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          current_step?: number
          description?: string | null
          end_date?: string | null
          form_data?: Json | null
          id?: string
          request_type_id?: string
          start_date?: string | null
          status?: Database["public"]["Enums"]["request_status"]
          submitter_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "requests_request_type_id_fkey"
            columns: ["request_type_id"]
            isOneToOne: false
            referencedRelation: "request_types"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "requests_submitter_id_fkey"
            columns: ["submitter_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      workspace_permission_rules: {
        Row: {
          allow_communication: boolean
          allow_publish: boolean
          allow_read: boolean
          allow_write: boolean
          allowed_paths: string[]
          auto_approve_enabled: boolean
          autonomy_level: string
          capability: string
          created_at: string
          expires_at: string | null
          external_services: string[]
          id: string
          is_active: boolean
          max_cost_usd: number
          max_duration_sec: number
          max_frequency_per_hour: number
          name: string
          target_system: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          allow_communication?: boolean
          allow_publish?: boolean
          allow_read?: boolean
          allow_write?: boolean
          allowed_paths?: string[]
          auto_approve_enabled?: boolean
          autonomy_level?: string
          capability: string
          created_at?: string
          expires_at?: string | null
          external_services?: string[]
          id?: string
          is_active?: boolean
          max_cost_usd?: number
          max_duration_sec?: number
          max_frequency_per_hour?: number
          name: string
          target_system: string
          updated_at?: string
        }
        Update: {
          allow_communication?: boolean
          allow_publish?: boolean
          allow_read?: boolean
          allow_write?: boolean
          allowed_paths?: string[]
          auto_approve_enabled?: boolean
          autonomy_level?: string
          capability?: string
          created_at?: string
          expires_at?: string | null
          external_services?: string[]
          id?: string
          is_active?: boolean
          max_cost_usd?: number
          max_duration_sec?: number
          max_frequency_per_hour?: number
          name?: string
          target_system?: string
          updated_at?: string
        }
        Relationships: []
      }
      workspace_request_events: {
        Row: {
          actor_label: string
          actor_type: string
          actor_user_id: string | null
          comment: string | null
          created_at: string
          event_type: string
          from_status: string | null
          id: string
          metadata: NonNullable<Json>
          request_id: string
          to_status: string | null
        }
        ComputedFields: never
        Insert: {
          actor_label: string
          actor_type?: string
          actor_user_id?: string | null
          comment?: string | null
          created_at?: string
          event_type: string
          from_status?: string | null
          id?: string
          metadata?: NonNullable<Json>
          request_id: string
          to_status?: string | null
        }
        Update: {
          actor_label?: string
          actor_type?: string
          actor_user_id?: string | null
          comment?: string | null
          created_at?: string
          event_type?: string
          from_status?: string | null
          id?: string
          metadata?: NonNullable<Json>
          request_id?: string
          to_status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "workspace_request_events_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "workspace_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      workspace_requests: {
        Row: {
          ai_model: string | null
          ai_provider: string | null
          approval_gate: string
          assigned_agent: string | null
          category: string
          created_at: string
          estimated_cost_usd: number
          estimated_duration_sec: number
          execution_method: string
          id: string
          owner_user_id: string | null
          payload: NonNullable<Json>
          priority: string
          queue_position: number | null
          request_code: string
          risk_level: string
          scheduled_for: string | null
          short_description: string
          source_system: string
          status: string
          task_name: string
          updated_at: string
          workflow_ref: string | null
        }
        ComputedFields: never
        Insert: {
          ai_model?: string | null
          ai_provider?: string | null
          approval_gate?: string
          assigned_agent?: string | null
          category: string
          created_at?: string
          estimated_cost_usd?: number
          estimated_duration_sec?: number
          execution_method?: string
          id?: string
          owner_user_id?: string | null
          payload?: NonNullable<Json>
          priority?: string
          queue_position?: number | null
          request_code: string
          risk_level?: string
          scheduled_for?: string | null
          short_description?: string
          source_system: string
          status?: string
          task_name: string
          updated_at?: string
          workflow_ref?: string | null
        }
        Update: {
          ai_model?: string | null
          ai_provider?: string | null
          approval_gate?: string
          assigned_agent?: string | null
          category?: string
          created_at?: string
          estimated_cost_usd?: number
          estimated_duration_sec?: number
          execution_method?: string
          id?: string
          owner_user_id?: string | null
          payload?: NonNullable<Json>
          priority?: string
          queue_position?: number | null
          request_code?: string
          risk_level?: string
          scheduled_for?: string | null
          short_description?: string
          source_system?: string
          status?: string
          task_name?: string
          updated_at?: string
          workflow_ref?: string | null
        }
        Relationships: []
      }
      workspace_settings: {
        Row: {
          key: string
          updated_at: string
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          value?: NonNullable<Json>
        }
        Update: {
          key?: string
          updated_at?: string
          value?: NonNullable<Json>
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      get_manager_profile_id: { Args: { _user_id: string }; Returns: string }
      get_user_role: {
        Args: { _user_id: string }
        Returns: Database["public"]["Enums"]["app_role"]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_manager_of: {
        Args: { _employee_user_id: string; _manager_user_id: string }
        Returns: boolean
      }
      seed_demo_data: { Args: { admin_user_id: string }; Returns: undefined }
    }
    Enums: {
      app_role: "admin" | "manager" | "employee"
      approval_action: "approved" | "rejected" | "change_requested"
      approver_type: "manager" | "admin"
      request_status:
        | "draft"
        | "submitted"
        | "in_review"
        | "approved"
        | "rejected"
        | "change_requested"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "manager", "employee"],
      approval_action: ["approved", "rejected", "change_requested"],
      approver_type: ["manager", "admin"],
      request_status: [
        "draft",
        "submitted",
        "in_review",
        "approved",
        "rejected",
        "change_requested",
      ],
    },
  },
} as const
