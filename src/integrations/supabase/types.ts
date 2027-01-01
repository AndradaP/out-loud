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
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      board_notes: {
        Row: {
          board_id: string
          body: string
          owner_id: string
          photo_id: string
          shown: boolean
        }
        ComputedFields: never
        Insert: {
          board_id: string
          body: string
          owner_id?: string
          photo_id: string
          shown?: boolean
        }
        Update: {
          board_id?: string
          body?: string
          owner_id?: string
          photo_id?: string
          shown?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "board_notes_board_id_fkey"
            columns: ["board_id"]
            isOneToOne: false
            referencedRelation: "boards"
            referencedColumns: ["id"]
          },
        ]
      }
      board_reports: {
        Row: {
          board_id: string
          created_at: string
          id: string
          reason: string | null
          reporter_id: string | null
        }
        ComputedFields: never
        Insert: {
          board_id: string
          created_at?: string
          id?: string
          reason?: string | null
          reporter_id?: string | null
        }
        Update: {
          board_id?: string
          created_at?: string
          id?: string
          reason?: string | null
          reporter_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "board_reports_board_id_fkey"
            columns: ["board_id"]
            isOneToOne: false
            referencedRelation: "boards"
            referencedColumns: ["id"]
          },
        ]
      }
      board_versions: {
        Row: {
          board_id: string
          content: NonNullable<Json>
          created_at: string
          id: string
          name: string
          notes: NonNullable<Json>
          number: number
          owner_id: string
        }
        ComputedFields: never
        Insert: {
          board_id: string
          content: NonNullable<Json>
          created_at?: string
          id?: string
          name: string
          notes?: NonNullable<Json>
          number: number
          owner_id: string
        }
        Update: {
          board_id?: string
          content?: NonNullable<Json>
          created_at?: string
          id?: string
          name?: string
          notes?: NonNullable<Json>
          number?: number
          owner_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "board_versions_board_id_fkey"
            columns: ["board_id"]
            isOneToOne: false
            referencedRelation: "boards"
            referencedColumns: ["id"]
          },
        ]
      }
      boards: {
        Row: {
          content: NonNullable<Json>
          copied: boolean
          created_at: string
          id: string
          inspired_by: string | null
          link_on: boolean
          maker_name: string | null
          name: string
          owner_id: string
          preview_file: string | null
          published_at: string | null
          revision: number
          updated_at: string
          version_number: number
          visibility: string
        }
        ComputedFields: never
        Insert: {
          content: NonNullable<Json>
          copied?: boolean
          created_at?: string
          id?: string
          inspired_by?: string | null
          link_on?: boolean
          maker_name?: string | null
          name?: string
          owner_id?: string
          preview_file?: string | null
          published_at?: string | null
          revision?: number
          updated_at?: string
          version_number?: number
          visibility?: string
        }
        Update: {
          content?: NonNullable<Json>
          copied?: boolean
          created_at?: string
          id?: string
          inspired_by?: string | null
          link_on?: boolean
          maker_name?: string | null
          name?: string
          owner_id?: string
          preview_file?: string | null
          published_at?: string | null
          revision?: number
          updated_at?: string
          version_number?: number
          visibility?: string
        }
        Relationships: []
      }
      hidden_boards: {
        Row: {
          asked_at: string | null
          board_id: string
          created_at: string
          kept_down_at: string | null
          message: string | null
          reason: string | null
          reported: boolean
        }
        ComputedFields: never
        Insert: {
          asked_at?: string | null
          board_id: string
          created_at?: string
          kept_down_at?: string | null
          message?: string | null
          reason?: string | null
          reported?: boolean
        }
        Update: {
          asked_at?: string | null
          board_id?: string
          created_at?: string
          kept_down_at?: string | null
          message?: string | null
          reason?: string | null
          reported?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "hidden_boards_board_id_fkey"
            columns: ["board_id"]
            isOneToOne: true
            referencedRelation: "boards"
            referencedColumns: ["id"]
          },
        ]
      }
      sharing_blocks: {
        Row: {
          board_name: string
          created_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          board_name: string
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          board_name?: string
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_block_sharing: { Args: { p_board: string }; Returns: undefined }
      admin_boards: {
        Args: Record<PropertyKey, never>
        Returns: {
          asked: boolean
          blocked: boolean
          can_block: boolean
          hidden: boolean
          id: string
          last_report: string
          maker_name: string
          message: string
          name: string
          preview_file: string
          reasons: string[]
          reports: number
          takedown_reason: string
        }[]
      }
      admin_clear_reports: { Args: { p_board: string }; Returns: undefined }
      admin_hide_board: {
        Args: { p_board: string; p_hidden: boolean; p_reason?: string }
        Returns: undefined
      }
      admin_keep_down: { Args: { p_board: string }; Returns: undefined }
      admin_sharing_blocks: {
        Args: Record<PropertyKey, never>
        Returns: {
          board_name: string
          created_at: string
          id: string
        }[]
      }
      admin_unblock_sharing: { Args: { p_block: string }; Returns: undefined }
      ask_for_another_look: {
        Args: { p_board: string; p_message?: string }
        Returns: undefined
      }
      gallery_boards: {
        Args: { p_before?: string; p_before_id?: string; p_limit?: number }
        Returns: {
          id: string
          inspiration: boolean
          maker_name: string
          name: string
          preview_file: string
          published_at: string
        }[]
      }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      report_board: {
        Args: { p_board: string; p_reason?: string }
        Returns: undefined
      }
      shared_board: { Args: { p_board: string }; Returns: Json }
      shared_file_path: {
        Args: { p_board: string; p_file: string; p_include_hidden?: boolean }
        Returns: string
      }
      start_new_version: { Args: { p_board: string }; Returns: number }
    }
    Enums: {
      app_role: "admin"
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
      app_role: ["admin"],
    },
  },
} as const
