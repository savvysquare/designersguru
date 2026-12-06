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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      boost_campaigns: {
        Row: {
          actions: NonNullable<Json>
          client_member_id: string | null
          client_name: string
          client_phone: string | null
          client_total: number
          created_at: string
          ends_at: string | null
          id: string
          instructions: string | null
          management_fee: number
          multiplier: number
          payment_status: string
          platform: string
          post_url: string
          scope: string
          status: string
          suggested_comments: string[]
          target_city: string | null
          target_state: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          actions: NonNullable<Json>
          client_member_id?: string | null
          client_name: string
          client_phone?: string | null
          client_total: number
          created_at?: string
          ends_at?: string | null
          id?: string
          instructions?: string | null
          management_fee?: number
          multiplier?: number
          payment_status?: string
          platform: string
          post_url: string
          scope?: string
          status?: string
          suggested_comments?: string[]
          target_city?: string | null
          target_state?: string | null
          title: string
        }
        Update: {
          actions?: NonNullable<Json>
          client_member_id?: string | null
          client_name?: string
          client_phone?: string | null
          client_total?: number
          created_at?: string
          ends_at?: string | null
          id?: string
          instructions?: string | null
          management_fee?: number
          multiplier?: number
          payment_status?: string
          platform?: string
          post_url?: string
          scope?: string
          status?: string
          suggested_comments?: string[]
          target_city?: string | null
          target_state?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "boost_campaigns_client_member_id_fkey"
            columns: ["client_member_id"]
            isOneToOne: false
            referencedRelation: "card_members"
            referencedColumns: ["id"]
          },
        ]
      }
      boost_ledger: {
        Row: {
          amount: number
          created_at: string
          id: string
          note: string | null
          promoter_id: string
          reference: string | null
          type: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          id?: string
          note?: string | null
          promoter_id: string
          reference?: string | null
          type: string
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          note?: string | null
          promoter_id?: string
          reference?: string | null
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "boost_ledger_promoter_id_fkey"
            columns: ["promoter_id"]
            isOneToOne: false
            referencedRelation: "boost_promoters"
            referencedColumns: ["id"]
          },
        ]
      }
      boost_pricing: {
        Row: {
          action: string
          active: boolean
          client_price: number
          label: string
          promoter_pay: number
          sort: number
        }
        ComputedFields: never
        Insert: {
          action: string
          active?: boolean
          client_price: number
          label: string
          promoter_pay: number
          sort?: number
        }
        Update: {
          action?: string
          active?: boolean
          client_price?: number
          label?: string
          promoter_pay?: number
          sort?: number
        }
        Relationships: []
      }
      boost_promoters: {
        Row: {
          account_name: string | null
          account_number: string | null
          bank_name: string | null
          city: string
          created_at: string
          email: string | null
          facebook: string | null
          failed_pin_attempts: number
          followers: NonNullable<Json>
          full_name: string
          id: string
          influence_note: string | null
          influence_proofs: string[]
          influence_status: string
          influence_tier: string
          instagram: string | null
          phone: string
          pin_hash: string
          pin_locked_until: string | null
          state: string
          status: string
          tiktok: string | null
          x_handle: string | null
          youtube: string | null
        }
        ComputedFields: never
        Insert: {
          account_name?: string | null
          account_number?: string | null
          bank_name?: string | null
          city: string
          created_at?: string
          email?: string | null
          facebook?: string | null
          failed_pin_attempts?: number
          followers?: NonNullable<Json>
          full_name: string
          id?: string
          influence_note?: string | null
          influence_proofs?: string[]
          influence_status?: string
          influence_tier?: string
          instagram?: string | null
          phone: string
          pin_hash: string
          pin_locked_until?: string | null
          state: string
          status?: string
          tiktok?: string | null
          x_handle?: string | null
          youtube?: string | null
        }
        Update: {
          account_name?: string | null
          account_number?: string | null
          bank_name?: string | null
          city?: string
          created_at?: string
          email?: string | null
          facebook?: string | null
          failed_pin_attempts?: number
          followers?: NonNullable<Json>
          full_name?: string
          id?: string
          influence_note?: string | null
          influence_proofs?: string[]
          influence_status?: string
          influence_tier?: string
          instagram?: string | null
          phone?: string
          pin_hash?: string
          pin_locked_until?: string | null
          state?: string
          status?: string
          tiktok?: string | null
          x_handle?: string | null
          youtube?: string | null
        }
        Relationships: []
      }
      boost_sessions: {
        Row: {
          created_at: string
          expires_at: string
          id: string
          promoter_id: string
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at: string
          id?: string
          promoter_id: string
          token_hash: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          id?: string
          promoter_id?: string
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "boost_sessions_promoter_id_fkey"
            columns: ["promoter_id"]
            isOneToOne: false
            referencedRelation: "boost_promoters"
            referencedColumns: ["id"]
          },
        ]
      }
      boost_settings: {
        Row: {
          card_transfer_bonus: number
          city_multiplier: number
          daily_task_cap: number
          id: boolean
          management_fee: number
          platform_multipliers: NonNullable<Json>
          state_multiplier: number
          transfer_fee: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          card_transfer_bonus?: number
          city_multiplier?: number
          daily_task_cap?: number
          id?: boolean
          management_fee?: number
          platform_multipliers?: NonNullable<Json>
          state_multiplier?: number
          transfer_fee?: number
          updated_at?: string
        }
        Update: {
          card_transfer_bonus?: number
          city_multiplier?: number
          daily_task_cap?: number
          id?: boolean
          management_fee?: number
          platform_multipliers?: NonNullable<Json>
          state_multiplier?: number
          transfer_fee?: number
          updated_at?: string
        }
        Relationships: []
      }
      boost_submissions: {
        Row: {
          action: string
          campaign_id: string
          comment_text: string | null
          created_at: string
          handle_used: string
          id: string
          payout: number
          promoter_id: string
          proof_path: string | null
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          action: string
          campaign_id: string
          comment_text?: string | null
          created_at?: string
          handle_used: string
          id?: string
          payout: number
          promoter_id: string
          proof_path?: string | null
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
        }
        Update: {
          action?: string
          campaign_id?: string
          comment_text?: string | null
          created_at?: string
          handle_used?: string
          id?: string
          payout?: number
          promoter_id?: string
          proof_path?: string | null
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "boost_submissions_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "boost_campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "boost_submissions_promoter_id_fkey"
            columns: ["promoter_id"]
            isOneToOne: false
            referencedRelation: "boost_promoters"
            referencedColumns: ["id"]
          },
        ]
      }
      boost_withdrawals: {
        Row: {
          account_name: string
          account_number: string
          amount: number
          bank_name: string
          created_at: string
          fee: number
          id: string
          processed_at: string | null
          processed_by: string | null
          promoter_id: string
          status: string
          transfer_reference: string | null
        }
        ComputedFields: never
        Insert: {
          account_name: string
          account_number: string
          amount: number
          bank_name: string
          created_at?: string
          fee?: number
          id?: string
          processed_at?: string | null
          processed_by?: string | null
          promoter_id: string
          status?: string
          transfer_reference?: string | null
        }
        Update: {
          account_name?: string
          account_number?: string
          amount?: number
          bank_name?: string
          created_at?: string
          fee?: number
          id?: string
          processed_at?: string | null
          processed_by?: string | null
          promoter_id?: string
          status?: string
          transfer_reference?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "boost_withdrawals_promoter_id_fkey"
            columns: ["promoter_id"]
            isOneToOne: false
            referencedRelation: "boost_promoters"
            referencedColumns: ["id"]
          },
        ]
      }
      briefs: {
        Row: {
          additional_notes: string | null
          admin_notes: string | null
          brand_colors: string | null
          brand_fonts: string | null
          brand_notes: string | null
          budget_range: string | null
          client_email: string
          client_name: string
          client_phone: string | null
          company_name: string | null
          created_at: string
          document_urls: Json | null
          goals: string | null
          has_logo: boolean | null
          id: string
          image_urls: Json | null
          inspiration: string | null
          logo_urls: Json | null
          project_description: string | null
          project_title: string
          project_type: string
          status: string
          target_audience: string | null
          timeline: string | null
          updated_at: string
          wants_logo_design: boolean | null
        }
        ComputedFields: never
        Insert: {
          additional_notes?: string | null
          admin_notes?: string | null
          brand_colors?: string | null
          brand_fonts?: string | null
          brand_notes?: string | null
          budget_range?: string | null
          client_email: string
          client_name: string
          client_phone?: string | null
          company_name?: string | null
          created_at?: string
          document_urls?: Json | null
          goals?: string | null
          has_logo?: boolean | null
          id?: string
          image_urls?: Json | null
          inspiration?: string | null
          logo_urls?: Json | null
          project_description?: string | null
          project_title: string
          project_type: string
          status?: string
          target_audience?: string | null
          timeline?: string | null
          updated_at?: string
          wants_logo_design?: boolean | null
        }
        Update: {
          additional_notes?: string | null
          admin_notes?: string | null
          brand_colors?: string | null
          brand_fonts?: string | null
          brand_notes?: string | null
          budget_range?: string | null
          client_email?: string
          client_name?: string
          client_phone?: string | null
          company_name?: string | null
          created_at?: string
          document_urls?: Json | null
          goals?: string | null
          has_logo?: boolean | null
          id?: string
          image_urls?: Json | null
          inspiration?: string | null
          logo_urls?: Json | null
          project_description?: string | null
          project_title?: string
          project_type?: string
          status?: string
          target_audience?: string | null
          timeline?: string | null
          updated_at?: string
          wants_logo_design?: boolean | null
        }
        Relationships: []
      }
      card_ledger: {
        Row: {
          amount: number
          created_at: string
          created_by: string | null
          id: string
          member_id: string
          note: string | null
          reference: string | null
          type: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          created_by?: string | null
          id?: string
          member_id: string
          note?: string | null
          reference?: string | null
          type: string
        }
        Update: {
          amount?: number
          created_at?: string
          created_by?: string | null
          id?: string
          member_id?: string
          note?: string | null
          reference?: string | null
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "card_ledger_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "card_members"
            referencedColumns: ["id"]
          },
        ]
      }
      card_members: {
        Row: {
          business_name: string
          card_code: string | null
          contact_name: string
          created_at: string
          email: string
          failed_pin_attempts: number
          id: string
          phone: string
          pin_hash: string
          pin_locked_until: string | null
          status: string
          tier: string
          total_topups: number
        }
        ComputedFields: never
        Insert: {
          business_name: string
          card_code?: string | null
          contact_name: string
          created_at?: string
          email: string
          failed_pin_attempts?: number
          id?: string
          phone: string
          pin_hash: string
          pin_locked_until?: string | null
          status?: string
          tier?: string
          total_topups?: number
        }
        Update: {
          business_name?: string
          card_code?: string | null
          contact_name?: string
          created_at?: string
          email?: string
          failed_pin_attempts?: number
          id?: string
          phone?: string
          pin_hash?: string
          pin_locked_until?: string | null
          status?: string
          tier?: string
          total_topups?: number
        }
        Relationships: []
      }
      card_orders: {
        Row: {
          created_at: string
          discount_amount: number
          id: string
          member_id: string
          member_total: number
          notes: string | null
          product_id: string
          quantity: number
          regular_total: number
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          discount_amount: number
          id?: string
          member_id: string
          member_total: number
          notes?: string | null
          product_id: string
          quantity: number
          regular_total: number
          status?: string
        }
        Update: {
          created_at?: string
          discount_amount?: number
          id?: string
          member_id?: string
          member_total?: number
          notes?: string | null
          product_id?: string
          quantity?: number
          regular_total?: number
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "card_orders_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "card_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "card_orders_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "card_products"
            referencedColumns: ["id"]
          },
        ]
      }
      card_products: {
        Row: {
          active: boolean
          category: string
          created_at: string
          description: string | null
          id: string
          image_url: string | null
          name: string
          regular_price: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          category: string
          created_at?: string
          description?: string | null
          id?: string
          image_url?: string | null
          name: string
          regular_price: number
        }
        Update: {
          active?: boolean
          category?: string
          created_at?: string
          description?: string | null
          id?: string
          image_url?: string | null
          name?: string
          regular_price?: number
        }
        Relationships: []
      }
      card_sessions: {
        Row: {
          created_at: string
          expires_at: string
          id: string
          member_id: string
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at: string
          id?: string
          member_id: string
          token_hash: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          id?: string
          member_id?: string
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "card_sessions_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "card_members"
            referencedColumns: ["id"]
          },
        ]
      }
      card_settings: {
        Row: {
          account_name: string
          account_number: string
          bank_name: string
          bronze_bonus: number
          bronze_discount: number
          gold_bonus: number
          gold_discount: number
          gold_threshold: number
          id: boolean
          silver_bonus: number
          silver_discount: number
          silver_threshold: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          account_name: string
          account_number: string
          bank_name: string
          bronze_bonus?: number
          bronze_discount?: number
          gold_bonus?: number
          gold_discount?: number
          gold_threshold?: number
          id?: boolean
          silver_bonus?: number
          silver_discount?: number
          silver_threshold?: number
          updated_at?: string
        }
        Update: {
          account_name?: string
          account_number?: string
          bank_name?: string
          bronze_bonus?: number
          bronze_discount?: number
          gold_bonus?: number
          gold_discount?: number
          gold_threshold?: number
          id?: boolean
          silver_bonus?: number
          silver_discount?: number
          silver_threshold?: number
          updated_at?: string
        }
        Relationships: []
      }
      chat_messages: {
        Row: {
          content: string
          created_at: string
          id: string
          metadata: Json | null
          order_id: string | null
          role: string
          session_token: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          metadata?: Json | null
          order_id?: string | null
          role: string
          session_token: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          metadata?: Json | null
          order_id?: string | null
          role?: string
          session_token?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_messages_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      clients: {
        Row: {
          auth_id: string | null
          created_at: string
          email: string | null
          id: string
          name: string | null
          phone: string | null
          session_token: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          auth_id?: string | null
          created_at?: string
          email?: string | null
          id?: string
          name?: string | null
          phone?: string | null
          session_token?: string | null
          updated_at?: string
        }
        Update: {
          auth_id?: string | null
          created_at?: string
          email?: string | null
          id?: string
          name?: string | null
          phone?: string | null
          session_token?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      leads: {
        Row: {
          company: string | null
          created_at: string
          email: string
          id: string
          name: string
          need: string | null
          notes: string | null
          website: string | null
        }
        ComputedFields: never
        Insert: {
          company?: string | null
          created_at?: string
          email: string
          id?: string
          name: string
          need?: string | null
          notes?: string | null
          website?: string | null
        }
        Update: {
          company?: string | null
          created_at?: string
          email?: string
          id?: string
          name?: string
          need?: string | null
          notes?: string | null
          website?: string | null
        }
        Relationships: []
      }
      orders: {
        Row: {
          admin_notes: string | null
          chat_summary: string | null
          client_id: string | null
          created_at: string
          discount_pct: number | null
          discount_usd: number | null
          id: string
          invoice_number: string | null
          line_items: Json | null
          notes: string | null
          payment_method: string | null
          payment_reference: string | null
          services_summary: string | null
          status: string
          subtotal_usd: number | null
          total_usd: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          chat_summary?: string | null
          client_id?: string | null
          created_at?: string
          discount_pct?: number | null
          discount_usd?: number | null
          id?: string
          invoice_number?: string | null
          line_items?: Json | null
          notes?: string | null
          payment_method?: string | null
          payment_reference?: string | null
          services_summary?: string | null
          status?: string
          subtotal_usd?: number | null
          total_usd?: number | null
          updated_at?: string
        }
        Update: {
          admin_notes?: string | null
          chat_summary?: string | null
          client_id?: string | null
          created_at?: string
          discount_pct?: number | null
          discount_usd?: number | null
          id?: string
          invoice_number?: string | null
          line_items?: Json | null
          notes?: string | null
          payment_method?: string | null
          payment_reference?: string | null
          services_summary?: string | null
          status?: string
          subtotal_usd?: number | null
          total_usd?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "orders_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          amount_usd: number
          created_at: string
          gateway_response: Json | null
          id: string
          method: string
          order_id: string
          paid_at: string | null
          status: string
          transaction_reference: string | null
        }
        ComputedFields: never
        Insert: {
          amount_usd: number
          created_at?: string
          gateway_response?: Json | null
          id?: string
          method: string
          order_id: string
          paid_at?: string | null
          status?: string
          transaction_reference?: string | null
        }
        Update: {
          amount_usd?: number
          created_at?: string
          gateway_response?: Json | null
          id?: string
          method?: string
          order_id?: string
          paid_at?: string | null
          status?: string
          transaction_reference?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payments_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      services: {
        Row: {
          base_price_usd: number
          created_at: string
          description: string | null
          example_scopes: string[] | null
          id: string
          is_active: boolean | null
          name: string
        }
        ComputedFields: never
        Insert: {
          base_price_usd: number
          created_at?: string
          description?: string | null
          example_scopes?: string[] | null
          id?: string
          is_active?: boolean | null
          name: string
        }
        Update: {
          base_price_usd?: number
          created_at?: string
          description?: string | null
          example_scopes?: string[] | null
          id?: string
          is_active?: boolean | null
          name?: string
        }
        Relationships: []
      }
      topup_requests: {
        Row: {
          amount: number
          created_at: string
          id: string
          member_id: string
          proof_url: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          transfer_reference: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          id?: string
          member_id: string
          proof_url?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          transfer_reference: string
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          member_id?: string
          proof_url?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          transfer_reference?: string
        }
        Relationships: [
          {
            foreignKeyName: "topup_requests_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "card_members"
            referencedColumns: ["id"]
          },
        ]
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
          role?: Database["public"]["Enums"]["app_role"]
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
      boost_eligible: {
        Args: {
          p_campaign: Omit<
            Database["public"]["Tables"]["boost_campaigns"]["Row"],
            Database["public"]["Tables"]["boost_campaigns"]["ComputedFields"]
          >
          p_promoter: Omit<
            Database["public"]["Tables"]["boost_promoters"]["Row"],
            Database["public"]["Tables"]["boost_promoters"]["ComputedFields"]
          >
        }
        Returns: boolean
      }
      boost_move_to_card: {
        Args: { p_amount: number; p_member_id: string; p_token_hash: string }
        Returns: Json
      }
      boost_process_withdrawal: {
        Args: {
          p_admin_id: string
          p_id: string
          p_paid: boolean
          p_reference?: string
        }
        Returns: string
      }
      boost_request_withdrawal: {
        Args: { p_amount: number; p_token_hash: string }
        Returns: string
      }
      boost_review_submission: {
        Args: {
          p_admin_id: string
          p_approve: boolean
          p_id: string
          p_note?: string
        }
        Returns: string
      }
      boost_session_promoter: {
        Args: { p_token_hash: string }
        Returns: string
      }
      boost_submit: {
        Args: {
          p_action: string
          p_campaign_id: string
          p_comment: string
          p_handle: string
          p_proof_path: string
          p_token_hash: string
        }
        Returns: string
      }
      card_adjust_member: {
        Args: {
          p_admin_id: string
          p_amount: number
          p_member_id: string
          p_note: string
        }
        Returns: number
      }
      card_approve_topup: {
        Args: { p_admin_id: string; p_request_id: string }
        Returns: Json
      }
      card_buy_boost: {
        Args: {
          p_city: string
          p_notes?: string
          p_platform: string
          p_post_url: string
          p_scope: string
          p_state: string
          p_targets: Json
          p_title: string
          p_token_hash: string
        }
        Returns: Json
      }
      card_counter_charge: {
        Args: { p_amount: number; p_note: string; p_token_hash: string }
        Returns: number
      }
      card_purchase: {
        Args: { p_items: Json; p_notes?: string; p_token_hash: string }
        Returns: Json
      }
      card_session_member: { Args: { p_token_hash: string }; Returns: string }
      generate_invoice_number: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
    }
    Enums: {
      app_role: "admin" | "user"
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
      app_role: ["admin", "user"],
    },
  },
} as const
