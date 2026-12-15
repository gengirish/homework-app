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
      class_members: {
        Row: {
          class_id: string
          created_at: string
          created_by: string
          ended_at: string | null
          id: string
          roll_number: number | null
          section_id: string
          started_at: string
          student_id: string
        }
        Insert: {
          class_id: string
          created_at?: string
          created_by: string
          ended_at?: string | null
          id?: string
          roll_number?: number | null
          section_id: string
          started_at?: string
          student_id: string
        }
        Update: {
          class_id?: string
          created_at?: string
          created_by?: string
          ended_at?: string | null
          id?: string
          roll_number?: number | null
          section_id?: string
          started_at?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "class_members_class_id_section_id_fkey"
            columns: ["class_id", "section_id"]
            isOneToOne: false
            referencedRelation: "sections"
            referencedColumns: ["class_id", "id"]
          },
          {
            foreignKeyName: "class_members_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_members_student_id_fkey"
            columns: ["student_id"]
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
      conversations: {
        Row: {
          closed_at: string | null
          created_at: string
          id: string
          last_message_at: string | null
          student_id: string
          teacher_id: string
        }
        Insert: {
          closed_at?: string | null
          created_at?: string
          id?: string
          last_message_at?: string | null
          student_id: string
          teacher_id: string
        }
        Update: {
          closed_at?: string | null
          created_at?: string
          id?: string
          last_message_at?: string | null
          student_id?: string
          teacher_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversations_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      evaluations: {
        Row: {
          corrected_at: string | null
          created_at: string
          feedback: string | null
          grade: string | null
          id: string
          marks: number | null
          published_at: string | null
          revised_deadline: string | null
          submission_id: string
          teacher_id: string
          updated_at: string
        }
        Insert: {
          corrected_at?: string | null
          created_at?: string
          feedback?: string | null
          grade?: string | null
          id?: string
          marks?: number | null
          published_at?: string | null
          revised_deadline?: string | null
          submission_id: string
          teacher_id: string
          updated_at?: string
        }
        Update: {
          corrected_at?: string | null
          created_at?: string
          feedback?: string | null
          grade?: string | null
          id?: string
          marks?: number | null
          published_at?: string | null
          revised_deadline?: string | null
          submission_id?: string
          teacher_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "evaluations_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: true
            referencedRelation: "submissions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "evaluations_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      group_members: {
        Row: {
          created_at: string
          group_id: string
          student_id: string
        }
        Insert: {
          created_at?: string
          group_id: string
          student_id: string
        }
        Update: {
          created_at?: string
          group_id?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "group_members_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_members_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      groups: {
        Row: {
          archived_at: string | null
          created_at: string
          id: string
          name: string
          subject_id: string
          teacher_id: string
          updated_at: string
        }
        Insert: {
          archived_at?: string | null
          created_at?: string
          id?: string
          name: string
          subject_id: string
          teacher_id?: string
          updated_at?: string
        }
        Update: {
          archived_at?: string | null
          created_at?: string
          id?: string
          name?: string
          subject_id?: string
          teacher_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "groups_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "groups_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      homework: {
        Row: {
          created_at: string
          deadline: string | null
          id: string
          instructions: string | null
          max_marks: number | null
          pdf_path: string | null
          pdf_size: number | null
          published_at: string | null
          status: Database["public"]["Enums"]["homework_status"]
          subject_id: string
          teacher_id: string
          title: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          deadline?: string | null
          id?: string
          instructions?: string | null
          max_marks?: number | null
          pdf_path?: string | null
          pdf_size?: number | null
          published_at?: string | null
          status?: Database["public"]["Enums"]["homework_status"]
          subject_id: string
          teacher_id?: string
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          deadline?: string | null
          id?: string
          instructions?: string | null
          max_marks?: number | null
          pdf_path?: string | null
          pdf_size?: number | null
          published_at?: string | null
          status?: Database["public"]["Enums"]["homework_status"]
          subject_id?: string
          teacher_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "homework_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "homework_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      homework_recipients: {
        Row: {
          created_at: string
          due_at: string
          homework_id: string
          student_id: string
          teacher_id: string
        }
        Insert: {
          created_at?: string
          due_at: string
          homework_id: string
          student_id: string
          teacher_id: string
        }
        Update: {
          created_at?: string
          due_at?: string
          homework_id?: string
          student_id?: string
          teacher_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "homework_recipients_homework_id_fkey"
            columns: ["homework_id"]
            isOneToOne: false
            referencedRelation: "homework"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "homework_recipients_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "homework_recipients_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      homework_targets: {
        Row: {
          class_id: string | null
          created_at: string
          group_id: string | null
          homework_id: string
          id: string
          section_id: string | null
          student_id: string | null
        }
        Insert: {
          class_id?: string | null
          created_at?: string
          group_id?: string | null
          homework_id: string
          id?: string
          section_id?: string | null
          student_id?: string | null
        }
        Update: {
          class_id?: string | null
          created_at?: string
          group_id?: string | null
          homework_id?: string
          id?: string
          section_id?: string | null
          student_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "homework_targets_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "homework_targets_class_id_section_id_fkey"
            columns: ["class_id", "section_id"]
            isOneToOne: false
            referencedRelation: "sections"
            referencedColumns: ["class_id", "id"]
          },
          {
            foreignKeyName: "homework_targets_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "homework_targets_homework_id_fkey"
            columns: ["homework_id"]
            isOneToOne: false
            referencedRelation: "homework"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "homework_targets_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "profiles"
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
          conversation_id: string
          created_at: string
          erased_at: string | null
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
          conversation_id: string
          created_at?: string
          erased_at?: string | null
          hidden_at?: string | null
          hidden_by?: string | null
          hidden_reason?: string | null
          id?: string
          sender_id?: string
        }
        Update: {
          attachment_mime?: string | null
          attachment_path?: string | null
          attachment_size?: number | null
          body?: string | null
          conversation_id?: string
          created_at?: string
          erased_at?: string | null
          hidden_at?: string | null
          hidden_by?: string | null
          hidden_reason?: string | null
          id?: string
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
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
      notifications: {
        Row: {
          created_at: string
          dedupe_key: string
          id: string
          payload: Json
          read_at: string | null
          type: Database["public"]["Enums"]["notification_type"]
          user_id: string
        }
        Insert: {
          created_at?: string
          dedupe_key: string
          id?: string
          payload: Json
          read_at?: string | null
          type: Database["public"]["Enums"]["notification_type"]
          user_id: string
        }
        Update: {
          created_at?: string
          dedupe_key?: string
          id?: string
          payload?: Json
          read_at?: string | null
          type?: Database["public"]["Enums"]["notification_type"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          email_deliverable: boolean
          first_name: string
          full_name: string
          id: string
          must_change_password: boolean
          role: Database["public"]["Enums"]["user_role"]
          status: Database["public"]["Enums"]["user_status"]
          updated_at: string
        }
        Insert: {
          created_at?: string
          email_deliverable?: boolean
          first_name: string
          full_name: string
          id: string
          must_change_password?: boolean
          role: Database["public"]["Enums"]["user_role"]
          status?: Database["public"]["Enums"]["user_status"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          email_deliverable?: boolean
          first_name?: string
          full_name?: string
          id?: string
          must_change_password?: boolean
          role?: Database["public"]["Enums"]["user_role"]
          status?: Database["public"]["Enums"]["user_status"]
          updated_at?: string
        }
        Relationships: []
      }
      sections: {
        Row: {
          archived_at: string | null
          class_id: string
          created_at: string
          id: string
          name: string
          updated_at: string
        }
        Insert: {
          archived_at?: string | null
          class_id: string
          created_at?: string
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          archived_at?: string | null
          class_id?: string
          created_at?: string
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sections_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
        ]
      }
      settings: {
        Row: {
          alert_channel: Database["public"]["Enums"]["alert_channel"]
          allowed_mime: string[]
          created_at: string
          id: boolean
          max_file_mb: number
          max_files_per_version: number
          school_name: string
          updated_at: string
          updated_by: string | null
          whatsapp_template: string
          whatsapp_template_language: string
        }
        Insert: {
          alert_channel?: Database["public"]["Enums"]["alert_channel"]
          allowed_mime?: string[]
          created_at?: string
          id?: boolean
          max_file_mb?: number
          max_files_per_version?: number
          school_name?: string
          updated_at?: string
          updated_by?: string | null
          whatsapp_template?: string
          whatsapp_template_language?: string
        }
        Update: {
          alert_channel?: Database["public"]["Enums"]["alert_channel"]
          allowed_mime?: string[]
          created_at?: string
          id?: boolean
          max_file_mb?: number
          max_files_per_version?: number
          school_name?: string
          updated_at?: string
          updated_by?: string | null
          whatsapp_template?: string
          whatsapp_template_language?: string
        }
        Relationships: [
          {
            foreignKeyName: "settings_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      student_contacts: {
        Row: {
          address: string | null
          consent_language: string | null
          consent_method: string | null
          consent_recorded_by: string | null
          consent_withdrawn_at: string | null
          created_at: string
          email: string
          guardian_consent_at: string | null
          guardian_name: string | null
          guardian_phone: string | null
          phone: string | null
          student_id: string
          updated_at: string
          whatsapp_opt_in: boolean
        }
        Insert: {
          address?: string | null
          consent_language?: string | null
          consent_method?: string | null
          consent_recorded_by?: string | null
          consent_withdrawn_at?: string | null
          created_at?: string
          email: string
          guardian_consent_at?: string | null
          guardian_name?: string | null
          guardian_phone?: string | null
          phone?: string | null
          student_id: string
          updated_at?: string
          whatsapp_opt_in?: boolean
        }
        Update: {
          address?: string | null
          consent_language?: string | null
          consent_method?: string | null
          consent_recorded_by?: string | null
          consent_withdrawn_at?: string | null
          created_at?: string
          email?: string
          guardian_consent_at?: string | null
          guardian_name?: string | null
          guardian_phone?: string | null
          phone?: string | null
          student_id?: string
          updated_at?: string
          whatsapp_opt_in?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "student_contacts_consent_recorded_by_fkey"
            columns: ["consent_recorded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_contacts_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: true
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
      submission_files: {
        Row: {
          created_at: string
          erased_at: string | null
          id: string
          mime: string
          path: string
          position: number
          size: number
          submission_id: string
        }
        Insert: {
          created_at?: string
          erased_at?: string | null
          id?: string
          mime: string
          path: string
          position: number
          size: number
          submission_id: string
        }
        Update: {
          created_at?: string
          erased_at?: string | null
          id?: string
          mime?: string
          path?: string
          position?: number
          size?: number
          submission_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "submission_files_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "submissions"
            referencedColumns: ["id"]
          },
        ]
      }
      submissions: {
        Row: {
          created_at: string
          due_at: string
          homework_id: string
          id: string
          is_late: boolean
          status: Database["public"]["Enums"]["submission_status"]
          student_id: string
          submitted_at: string | null
          version: number
        }
        Insert: {
          created_at?: string
          due_at: string
          homework_id: string
          id?: string
          is_late?: boolean
          status?: Database["public"]["Enums"]["submission_status"]
          student_id: string
          submitted_at?: string | null
          version: number
        }
        Update: {
          created_at?: string
          due_at?: string
          homework_id?: string
          id?: string
          is_late?: boolean
          status?: Database["public"]["Enums"]["submission_status"]
          student_id?: string
          submitted_at?: string | null
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "submissions_homework_id_student_id_fkey"
            columns: ["homework_id", "student_id"]
            isOneToOne: false
            referencedRelation: "homework_recipients"
            referencedColumns: ["homework_id", "student_id"]
          },
        ]
      }
      teacher_assignments: {
        Row: {
          class_id: string | null
          created_at: string
          created_by: string
          ended_at: string | null
          id: string
          section_id: string | null
          started_at: string
          student_id: string | null
          subject_id: string
          teacher_id: string
        }
        Insert: {
          class_id?: string | null
          created_at?: string
          created_by?: string
          ended_at?: string | null
          id?: string
          section_id?: string | null
          started_at?: string
          student_id?: string | null
          subject_id: string
          teacher_id: string
        }
        Update: {
          class_id?: string | null
          created_at?: string
          created_by?: string
          ended_at?: string | null
          id?: string
          section_id?: string | null
          started_at?: string
          student_id?: string | null
          subject_id?: string
          teacher_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "teacher_assignments_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teacher_assignments_class_id_section_id_fkey"
            columns: ["class_id", "section_id"]
            isOneToOne: false
            referencedRelation: "sections"
            referencedColumns: ["class_id", "id"]
          },
          {
            foreignKeyName: "teacher_assignments_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teacher_assignments_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teacher_assignments_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teacher_assignments_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_log: {
        Row: {
          attempts: number
          channel: Database["public"]["Enums"]["alert_channel"]
          claimed_until: string | null
          created_at: string
          delivered_at: string | null
          error_code: string | null
          failed_at: string | null
          homework_id: string
          id: string
          meta_message_id: string | null
          read_at: string | null
          sent_at: string | null
          status: Database["public"]["Enums"]["alert_status"]
          student_id: string
          template: string
        }
        Insert: {
          attempts?: number
          channel?: Database["public"]["Enums"]["alert_channel"]
          claimed_until?: string | null
          created_at?: string
          delivered_at?: string | null
          error_code?: string | null
          failed_at?: string | null
          homework_id: string
          id?: string
          meta_message_id?: string | null
          read_at?: string | null
          sent_at?: string | null
          status?: Database["public"]["Enums"]["alert_status"]
          student_id: string
          template: string
        }
        Update: {
          attempts?: number
          channel?: Database["public"]["Enums"]["alert_channel"]
          claimed_until?: string | null
          created_at?: string
          delivered_at?: string | null
          error_code?: string | null
          failed_at?: string | null
          homework_id?: string
          id?: string
          meta_message_id?: string | null
          read_at?: string | null
          sent_at?: string | null
          status?: Database["public"]["Enums"]["alert_status"]
          student_id?: string
          template?: string
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_log_homework_id_student_id_fkey"
            columns: ["homework_id", "student_id"]
            isOneToOne: false
            referencedRelation: "homework_recipients"
            referencedColumns: ["homework_id", "student_id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_user_flags: {
        Args: never
        Returns: {
          email_deliverable: boolean
          must_change_password: boolean
          user_id: string
        }[]
      }
      approve_email_change: {
        Args: { p_actor: string; p_new_email: string; p_user_id: string }
        Returns: undefined
      }
      approve_password_change: {
        Args: { p_user_id: string }
        Returns: undefined
      }
      attach_homework_pdf: {
        Args: {
          p_homework_id: string
          p_object_id: string
          p_path: string
          p_size: number
          p_user_id: string
        }
        Returns: undefined
      }
      attach_submission_file: {
        Args: {
          p_mime: string
          p_object_id: string
          p_path: string
          p_size: number
          p_submission_id: string
          p_user_id: string
        }
        Returns: string
      }
      clear_must_change_password: {
        Args: { p_user_id: string }
        Returns: undefined
      }
      count_file_check: { Args: never; Returns: undefined }
      count_homework_audience: {
        Args: { p_homework_id: string }
        Returns: number
      }
      create_deadline_reminders: { Args: never; Returns: number }
      create_user_records: {
        Args: {
          p_actor: string
          p_contacts?: Json
          p_email_deliverable?: boolean
          p_first_name: string
          p_full_name: string
          p_must_change_password?: boolean
          p_role: Database["public"]["Enums"]["user_role"]
          p_user_id: string
        }
        Returns: undefined
      }
      get_upload_limits: {
        Args: never
        Returns: {
          allowed_mime: string[]
          max_file_mb: number
          max_files_per_version: number
        }[]
      }
      hide_message: {
        Args: { p_message_id: string; p_reason: string }
        Returns: undefined
      }
      log_admin_event: {
        Args: { p_action: string; p_details?: Json; p_target_user?: string }
        Returns: undefined
      }
      move_student: {
        Args: {
          p_move_open?: boolean
          p_roll_number?: number
          p_student_id: string
          p_to_section: string
        }
        Returns: {
          left_without_teacher: number
          moved: number
        }[]
      }
      my_account: {
        Args: never
        Returns: {
          first_name: string
          full_name: string
          id: string
          must_change_password: boolean
          role: Database["public"]["Enums"]["user_role"]
          status: Database["public"]["Enums"]["user_status"]
        }[]
      }
      my_flagged_messages: {
        Args: { p_conversation_id: string }
        Returns: string[]
      }
      my_homework_counts: {
        Args: never
        Returns: {
          handed_in: number
          homework_id: string
          is_open: boolean
          late: number
          recipients: number
          waiting: number
        }[]
      }
      my_students: {
        Args: never
        Returns: {
          student_id: string
          subject_id: string
        }[]
      }
      needs_teacher: {
        Args: never
        Returns: {
          due_at: string
          homework_id: string
          latest_status: Database["public"]["Enums"]["submission_status"]
          student_id: string
          student_name: string
          subject_id: string
          subject_name: string
          teacher_id: string
          teacher_name: string
          title: string
        }[]
      }
      open_conversation: { Args: { p_other_user: string }; Returns: string }
      prepare_upload: {
        Args: {
          p_kind: string
          p_mime: string
          p_parent_id: string
          p_size: number
        }
        Returns: {
          bucket: string
          path: string
        }[]
      }
      publish_evaluation: {
        Args: {
          p_feedback?: string
          p_grade?: string
          p_marks: number
          p_submission_id: string
        }
        Returns: undefined
      }
      publish_homework: { Args: { p_homework_id: string }; Returns: number }
      reassign_homework: {
        Args: {
          p_homework_id: string
          p_student_ids: string[]
          p_to_teacher_id: string
        }
        Returns: number
      }
      removed_messages: {
        Args: { p_conversation_id: string }
        Returns: {
          created_at: string
          id: string
          sender_id: string
        }[]
      }
      replace_teacher: {
        Args: {
          p_assignment_id: string
          p_move_open?: boolean
          p_to_teacher_id: string
        }
        Returns: {
          left_without_teacher: number
          moved: number
        }[]
      }
      require_password_change: {
        Args: {
          p_actor: string
          p_email_deliverable?: boolean
          p_user_id: string
        }
        Returns: undefined
      }
      return_submission: {
        Args: {
          p_feedback: string
          p_revised_deadline: string
          p_submission_id: string
        }
        Returns: number
      }
      review_flag: { Args: { p_message_id: string }; Returns: undefined }
      save_evaluation: {
        Args: {
          p_feedback?: string
          p_grade?: string
          p_marks?: number
          p_submission_id: string
        }
        Returns: undefined
      }
      save_homework: {
        Args: {
          p_deadline?: string
          p_homework_id?: string
          p_instructions?: string
          p_max_marks?: number
          p_subject_id: string
          p_targets: Json
          p_title: string
        }
        Returns: string
      }
      send_attachment: {
        Args: {
          p_body: string
          p_conversation_id: string
          p_message_id: string
          p_mime: string
          p_object_id: string
          p_path: string
          p_size: number
          p_user_id: string
        }
        Returns: undefined
      }
      set_guardian_consent: {
        Args: {
          p_given: boolean
          p_language: string
          p_method: string
          p_opt_in: boolean
          p_student_id: string
        }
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
      start_submission: { Args: { p_homework_id: string }; Returns: string }
      submit_submission: {
        Args: { p_submission_id: string }
        Returns: {
          is_late: boolean
          submitted_at: string
        }[]
      }
      transfer_student: {
        Args: {
          p_move_open?: boolean
          p_student_id: string
          p_subject_id: string
          p_to_teacher_id: string
        }
        Returns: {
          left_without_teacher: number
          moved: number
        }[]
      }
      unlinked_files: {
        Args: { p_limit?: number }
        Returns: {
          bucket: string
          path: string
        }[]
      }
    }
    Enums: {
      alert_channel: "whatsapp" | "email" | "off"
      alert_status: "queued" | "sent" | "delivered" | "read" | "failed"
      flag_outcome: "cleared" | "hidden"
      homework_status: "draft" | "published"
      notification_type:
        | "new_homework"
        | "submission_received"
        | "evaluated"
        | "resubmission_requested"
        | "new_message"
        | "deadline_reminder"
      submission_status: "draft" | "submitted" | "evaluated" | "resubmit"
      user_role: "admin" | "teacher" | "student"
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
      alert_channel: ["whatsapp", "email", "off"],
      alert_status: ["queued", "sent", "delivered", "read", "failed"],
      flag_outcome: ["cleared", "hidden"],
      homework_status: ["draft", "published"],
      notification_type: [
        "new_homework",
        "submission_received",
        "evaluated",
        "resubmission_requested",
        "new_message",
        "deadline_reminder",
      ],
      submission_status: ["draft", "submitted", "evaluated", "resubmit"],
      user_role: ["admin", "teacher", "student"],
      user_status: ["active", "suspended", "deactivated"],
    },
  },
} as const

