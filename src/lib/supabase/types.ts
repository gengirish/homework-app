export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  public: {
    Tables: {
      audit_log: {
        Row: {
          action: string
          actor_id: string | null
          after: Json | null
          at: string
          before: Json | null
          entity: string
          entity_id: string | null
          erased_at: string | null
          id: number
          reason: string | null
        }
        Insert: {
          action: string
          actor_id?: string | null
          after?: Json | null
          at?: string
          before?: Json | null
          entity: string
          entity_id?: string | null
          erased_at?: string | null
          id?: never
          reason?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          after?: Json | null
          at?: string
          before?: Json | null
          entity?: string
          entity_id?: string | null
          erased_at?: string | null
          id?: never
          reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "audit_log_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      classes: {
        Row: {
          academic_year: string
          archived_at: string | null
          created_at: string
          id: string
          name: string
          updated_at: string
        }
        Insert: {
          academic_year: string
          archived_at?: string | null
          created_at?: string
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          academic_year?: string
          archived_at?: string | null
          created_at?: string
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      group_members: {
        Row: {
          added_at: string
          added_by: string
          created_at: string
          group_id: string
          id: string
          last_read_at: string
          person_id: string
          removed_at: string | null
          removed_by: string | null
        }
        Insert: {
          added_at?: string
          added_by: string
          created_at?: string
          group_id: string
          id?: string
          last_read_at?: string
          person_id: string
          removed_at?: string | null
          removed_by?: string | null
        }
        Update: {
          added_at?: string
          added_by?: string
          created_at?: string
          group_id?: string
          id?: string
          last_read_at?: string
          person_id?: string
          removed_at?: string | null
          removed_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "group_members_added_by_fkey"
            columns: ["added_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_members_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_members_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_members_removed_by_fkey"
            columns: ["removed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      groups: {
        Row: {
          archived_at: string | null
          archived_by: string | null
          class_id: string
          created_at: string
          created_by: string
          id: string
          last_message_at: string | null
          name: string
          subject_id: string
          updated_at: string
        }
        Insert: {
          archived_at?: string | null
          archived_by?: string | null
          class_id: string
          created_at?: string
          created_by: string
          id?: string
          last_message_at?: string | null
          name: string
          subject_id: string
          updated_at?: string
        }
        Update: {
          archived_at?: string | null
          archived_by?: string | null
          class_id?: string
          created_at?: string
          created_by?: string
          id?: string
          last_message_at?: string | null
          name?: string
          subject_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "groups_archived_by_fkey"
            columns: ["archived_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "groups_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "groups_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "groups_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      message_flags: {
        Row: {
          created_at: string
          message_id: string
          outcome: Database["public"]["Enums"]["flag_outcome"] | null
          reasons: string[]
          reviewed_at: string | null
          reviewed_by: string | null
        }
        Insert: {
          created_at?: string
          message_id: string
          outcome?: Database["public"]["Enums"]["flag_outcome"] | null
          reasons: string[]
          reviewed_at?: string | null
          reviewed_by?: string | null
        }
        Update: {
          created_at?: string
          message_id?: string
          outcome?: Database["public"]["Enums"]["flag_outcome"] | null
          reasons?: string[]
          reviewed_at?: string | null
          reviewed_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "message_flags_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: true
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "message_flags_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          attachment_mime: string | null
          attachment_path: string | null
          attachment_size: number | null
          body: string | null
          client_id: string
          created_at: string
          erased_at: string | null
          erased_by: string | null
          group_id: string
          hidden_at: string | null
          hidden_by: string | null
          hidden_reason: string | null
          id: string
          sender_id: string
        }
        Insert: {
          attachment_mime?: string | null
          attachment_path?: string | null
          attachment_size?: number | null
          body?: string | null
          client_id: string
          created_at?: string
          erased_at?: string | null
          erased_by?: string | null
          group_id: string
          hidden_at?: string | null
          hidden_by?: string | null
          hidden_reason?: string | null
          id?: string
          sender_id: string
        }
        Update: {
          attachment_mime?: string | null
          attachment_path?: string | null
          attachment_size?: number | null
          body?: string | null
          client_id?: string
          created_at?: string
          erased_at?: string | null
          erased_by?: string | null
          group_id?: string
          hidden_at?: string | null
          hidden_by?: string | null
          hidden_reason?: string | null
          id?: string
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_erased_by_fkey"
            columns: ["erased_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_hidden_by_fkey"
            columns: ["hidden_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      parent_links: {
        Row: {
          created_at: string
          created_by: string
          parent_id: string
          student_id: string
        }
        Insert: {
          created_at?: string
          created_by: string
          parent_id: string
          student_id: string
        }
        Update: {
          created_at?: string
          created_by?: string
          parent_id?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "parent_links_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "parent_links_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "parent_links_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      person_contacts: {
        Row: {
          created_at: string
          email: string | null
          login_suffix: string | null
          person_id: string
          phone: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          email?: string | null
          login_suffix?: string | null
          person_id: string
          phone: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string | null
          login_suffix?: string | null
          person_id?: string
          phone?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "person_contacts_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          display_name: string
          full_name: string
          id: string
          is_lead: boolean
          role: Database["public"]["Enums"]["user_role"]
          status: Database["public"]["Enums"]["user_status"]
          updated_at: string
        }
        Insert: {
          created_at?: string
          display_name: string
          full_name: string
          id: string
          is_lead?: boolean
          role: Database["public"]["Enums"]["user_role"]
          status?: Database["public"]["Enums"]["user_status"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          display_name?: string
          full_name?: string
          id?: string
          is_lead?: boolean
          role?: Database["public"]["Enums"]["user_role"]
          status?: Database["public"]["Enums"]["user_status"]
          updated_at?: string
        }
        Relationships: []
      }
      push_outbox: {
        Row: {
          attempts: number
          claimed_until: string | null
          created_at: string
          id: number
          last_error: string | null
          message_id: string
          recipient_id: string
          sent_at: string | null
          status: Database["public"]["Enums"]["push_status"]
        }
        Insert: {
          attempts?: number
          claimed_until?: string | null
          created_at?: string
          id?: never
          last_error?: string | null
          message_id: string
          recipient_id: string
          sent_at?: string | null
          status?: Database["public"]["Enums"]["push_status"]
        }
        Update: {
          attempts?: number
          claimed_until?: string | null
          created_at?: string
          id?: never
          last_error?: string | null
          message_id?: string
          recipient_id?: string
          sent_at?: string | null
          status?: Database["public"]["Enums"]["push_status"]
        }
        Relationships: [
          {
            foreignKeyName: "push_outbox_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "push_outbox_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          last_success_at: string | null
          p256dh: string
          platform: string
          user_id: string
        }
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          last_success_at?: string | null
          p256dh: string
          platform: string
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          last_success_at?: string | null
          p256dh?: string
          platform?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_subscriptions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      subjects: {
        Row: {
          archived_at: string | null
          created_at: string
          id: string
          name: string
          updated_at: string
        }
        Insert: {
          archived_at?: string | null
          created_at?: string
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          archived_at?: string | null
          created_at?: string
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      add_members: {
        Args: {
          p_group_id: string
          p_parent_ids?: string[]
          p_person_ids: string[]
        }
        Returns: {
          added: boolean
          person_id: string
        }[]
      }
      admin_group_events: {
        Args: {
          p_before_at?: string
          p_before_key?: string
          p_group_id: string
          p_limit?: number
        }
        Returns: {
          action: string
          actor_name: string
          at: string
          event_key: string
          message_id: string
          person_name: string
          reason: string
        }[]
      }
      admin_group_history: {
        Args: {
          p_before_at?: string
          p_before_id?: string
          p_from?: string
          p_group_id: string
          p_limit?: number
          p_sender?: string
          p_to?: string
          p_type?: string
        }
        Returns: {
          attachment_mime: string
          attachment_size: number
          body: string
          created_at: string
          file_name: string
          flag_outcome: string
          flag_reasons: string[]
          hidden_at: string
          hidden_by_name: string
          hidden_reason: string
          kind: string
          message_id: string
          sender_id: string
          sender_is_member: boolean
          sender_label: string
          sender_name: string
          status: string
        }[]
      }
      admin_people: {
        Args: never
        Returns: {
          created_at: string
          display_name: string
          email: string
          full_name: string
          is_lead: boolean
          login_suffix: string
          person_id: string
          phone: string
          role: Database["public"]["Enums"]["user_role"]
          status: Database["public"]["Enums"]["user_status"]
        }[]
      }
      approve_login_change: {
        Args: {
          p_actor: string
          p_new_phone: string
          p_new_suffix: string
          p_user_id: string
        }
        Returns: undefined
      }
      approve_password_change: {
        Args: { p_actor: string; p_user_id: string }
        Returns: undefined
      }
      archive_group: {
        Args: { p_group_id: string; p_reason?: string }
        Returns: undefined
      }
      attachment_path_for: {
        Args: { p_message_id: string; p_user_id: string }
        Returns: string
      }
      claim_push: {
        Args: { p_limit?: number; p_message_id?: string }
        Returns: {
          body: string
          group_id: string
          outbox_id: number
          recipient_id: string
          subscriptions: Json
          title: string
          unread_total: number
        }[]
      }
      count_file_check: { Args: never; Returns: undefined }
      create_group: {
        Args: { p_class_id: string; p_name: string; p_subject_id: string }
        Returns: string
      }
      create_user_records: {
        Args: {
          p_actor: string
          p_display_name: string
          p_email: string
          p_full_name: string
          p_is_lead: boolean
          p_login_suffix: string
          p_phone: string
          p_role: Database["public"]["Enums"]["user_role"]
          p_user_id: string
        }
        Returns: undefined
      }
      delete_push_subscription: {
        Args: { p_endpoint: string }
        Returns: undefined
      }
      drop_push_subscriptions: {
        Args: { p_actor: string; p_user_id: string }
        Returns: undefined
      }
      export_group: {
        Args: {
          p_format: string
          p_from: string
          p_group_id: string
          p_to: string
        }
        Returns: {
          body: string
          created_at: string
          file_name: string
          file_size: number
          hidden_at: string
          hidden_by_name: string
          hidden_reason: string
          kind: string
          message_id: string
          sender_label: string
          sender_name: string
          status: string
        }[]
      }
      export_group_json: {
        Args: {
          p_format: string
          p_from: string
          p_group_id: string
          p_to: string
        }
        Returns: Json
      }
      get_upload_limits: {
        Args: never
        Returns: {
          allowed_mime: string[]
          max_file_bytes: number
          max_files_per_message: number
        }[]
      }
      group_messages: {
        Args: {
          p_after?: string
          p_before?: string
          p_group_id: string
          p_limit?: number
        }
        Returns: {
          attachment_mime: string
          attachment_size: number
          body: string
          created_at: string
          id: string
          is_hidden: boolean
          is_mine: boolean
          sender_id: string
          sender_label: string
          sender_name: string
        }[]
      }
      group_people: {
        Args: { p_group_id: string }
        Returns: {
          display_name: string
          is_me: boolean
          label: string
          person_id: string
          role: Database["public"]["Enums"]["user_role"]
        }[]
      }
      hide_message: {
        Args: { p_message_id: string; p_reason: string }
        Returns: undefined
      }
      link_parent: {
        Args: { p_parent_id: string; p_student_id: string }
        Returns: undefined
      }
      mark_read: {
        Args: { p_group_id: string; p_message_id: string }
        Returns: number
      }
      my_account: {
        Args: never
        Returns: {
          display_name: string
          full_name: string
          id: string
          is_lead: boolean
          login_id: string
          role: Database["public"]["Enums"]["user_role"]
          status: Database["public"]["Enums"]["user_status"]
        }[]
      }
      my_groups: {
        Args: never
        Returns: {
          class_name: string
          group_id: string
          last_message_at: string
          last_message_id: string
          last_preview: string
          last_sender_name: string
          name: string
          subject_name: string
          unread_count: number
        }[]
      }
      note_sign_in_failure: { Args: { p_key: string }; Returns: undefined }
      prepare_upload: {
        Args: { p_group_id: string; p_mime: string; p_size: number }
        Returns: {
          bucket: string
          path: string
        }[]
      }
      push_health: { Args: { p_days?: number; p_tz?: string }; Returns: Json }
      record_push_result: {
        Args: {
          p_dead_subscription_ids: string[]
          p_error: string
          p_outbox_id: number
          p_outcome: string
          p_sent_subscription_ids?: string[]
        }
        Returns: undefined
      }
      record_test_push: {
        Args: { p_dead_ids: string[]; p_sent_ids: string[]; p_user_id: string }
        Returns: undefined
      }
      remove_member: {
        Args: {
          p_group_id: string
          p_parent_ids?: string[]
          p_person_id: string
        }
        Returns: undefined
      }
      restore_group: { Args: { p_group_id: string }; Returns: undefined }
      review_flag: { Args: { p_message_id: string }; Returns: undefined }
      save_push_subscription: {
        Args: {
          p_auth: string
          p_endpoint: string
          p_p256dh: string
          p_platform: string
        }
        Returns: undefined
      }
      send_attachment: {
        Args: {
          p_body: string
          p_client_id: string
          p_group_id: string
          p_mime: string
          p_object_id: string
          p_path: string
          p_size: number
          p_user_id: string
        }
        Returns: {
          created_at: string
          id: string
        }[]
      }
      send_message: {
        Args: { p_body: string; p_client_id: string; p_group_id: string }
        Returns: {
          created_at: string
          id: string
        }[]
      }
      set_lead: {
        Args: { p_is_lead: boolean; p_user_id: string }
        Returns: undefined
      }
      set_user_status: {
        Args: {
          p_reason?: string
          p_status: Database["public"]["Enums"]["user_status"]
          p_user_id: string
        }
        Returns: undefined
      }
      sign_in_blocked: { Args: { p_key: string }; Returns: boolean }
      sweep: {
        Args: never
        Returns: {
          approvals: number
          outbox_rows: number
          rate_rows: number
        }[]
      }
      test_push_target: {
        Args: { p_endpoint: string; p_user_id: string }
        Returns: {
          auth: string
          endpoint: string
          id: string
          p256dh: string
        }[]
      }
      unlink_parent: {
        Args: { p_parent_id: string; p_student_id: string }
        Returns: undefined
      }
      unlinked_files: {
        Args: { p_limit?: number }
        Returns: {
          bucket: string
          path: string
        }[]
      }
      update_group: {
        Args: {
          p_class_id: string
          p_group_id: string
          p_name: string
          p_subject_id: string
        }
        Returns: undefined
      }
      withdraw_password_change: {
        Args: { p_user_id: string }
        Returns: undefined
      }
    }
    Enums: {
      flag_outcome: "cleared" | "hidden"
      push_status: "pending" | "sent" | "failed" | "skipped"
      user_role: "admin" | "teacher" | "student" | "parent"
      user_status: "active" | "suspended" | "deactivated"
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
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
      flag_outcome: ["cleared", "hidden"],
      push_status: ["pending", "sent", "failed", "skipped"],
      user_role: ["admin", "teacher", "student", "parent"],
      user_status: ["active", "suspended", "deactivated"],
    },
  },
} as const

