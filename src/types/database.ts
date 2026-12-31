// AUTOGENERERT av scripts/gen-db-types.py fra supabase/migrations. Ikke rediger for hånd.

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  public: {
    Tables: {
      accounting_exports: {
        Row: {
          id: string
          organization_id: string
          format: string
          period_start: string
          period_end: string
          voucher_from: number | null
          voucher_to: number | null
          entries: number
          created_by: string | null
          created_at: string
        }
        Insert: {
          id?: string
          organization_id: string
          format: string
          period_start: string
          period_end: string
          voucher_from?: number | null
          voucher_to?: number | null
          entries?: number
          created_by?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          organization_id?: string
          format?: string
          period_start?: string
          period_end?: string
          voucher_from?: number | null
          voucher_to?: number | null
          entries?: number
          created_by?: string | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "accounting_exports_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      accounting_settings: {
        Row: {
          organization_id: string
          accounts: Json
          export_format: string
          next_voucher: number
          updated_at: string
          compliance: Json
        }
        Insert: {
          organization_id: string
          accounts?: Json
          export_format?: string
          next_voucher?: number
          updated_at?: string
          compliance?: Json
        }
        Update: {
          organization_id?: string
          accounts?: Json
          export_format?: string
          next_voucher?: number
          updated_at?: string
          compliance?: Json
        }
        Relationships: [
          {
            foreignKeyName: "accounting_settings_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: true
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      activity_log: {
        Row: {
          id: number
          organization_id: string
          actor_id: string | null
          actor_type: string
          entity_type: string
          entity_id: string | null
          action: string
          summary: string | null
          data: Json
          created_at: string
        }
        Insert: {
          id?: never
          organization_id: string
          actor_id?: string | null
          actor_type?: string
          entity_type: string
          entity_id?: string | null
          action: string
          summary?: string | null
          data?: Json
          created_at?: string
        }
        Update: {
          id?: never
          organization_id?: string
          actor_id?: string | null
          actor_type?: string
          entity_type?: string
          entity_id?: string | null
          action?: string
          summary?: string | null
          data?: Json
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "activity_log_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      addon_orders: {
        Row: {
          id: string
          organization_id: string
          booking_id: string
          property_id: string
          items: Json
          total: number
          status: string
          payment_id: string | null
          task_ids: string[]
          created_at: string
        }
        Insert: {
          id?: string
          organization_id: string
          booking_id: string
          property_id: string
          items: Json
          total: number
          status?: string
          payment_id?: string | null
          task_ids?: string[]
          created_at?: string
        }
        Update: {
          id?: string
          organization_id?: string
          booking_id?: string
          property_id?: string
          items?: Json
          total?: number
          status?: string
          payment_id?: string | null
          task_ids?: string[]
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "addon_orders_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "addon_orders_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "addon_orders_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "payments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "addon_orders_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
        ]
      }
      addons: {
        Row: {
          id: string
          organization_id: string
          property_ids: string[] | null
          name: string
          description: string
          price: number
          unit: string
          vat_kind: string
          task: Json | null
          order_deadline_hours: number
          icon: string
          active: boolean
          created_at: string
        }
        Insert: {
          id?: string
          organization_id: string
          property_ids?: string[] | null
          name: string
          description?: string
          price: number
          unit?: string
          vat_kind?: string
          task?: Json | null
          order_deadline_hours?: number
          icon?: string
          active?: boolean
          created_at?: string
        }
        Update: {
          id?: string
          organization_id?: string
          property_ids?: string[] | null
          name?: string
          description?: string
          price?: number
          unit?: string
          vat_kind?: string
          task?: Json | null
          order_deadline_hours?: number
          icon?: string
          active?: boolean
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "addons_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_briefs: {
        Row: {
          organization_id: string
          day: string
          body: string
          generated_at: string
        }
        Insert: {
          organization_id: string
          day: string
          body: string
          generated_at?: string
        }
        Update: {
          organization_id?: string
          day?: string
          body?: string
          generated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_briefs_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_usage: {
        Row: {
          id: number
          organization_id: string
          user_id: string | null
          task: string
          model: string | null
          input_tokens: number
          output_tokens: number
          cost_usd: number | null
          created_at: string
        }
        Insert: {
          id?: never
          organization_id: string
          user_id?: string | null
          task: string
          model?: string | null
          input_tokens?: number
          output_tokens?: number
          cost_usd?: number | null
          created_at?: string
        }
        Update: {
          id?: never
          organization_id?: string
          user_id?: string | null
          task?: string
          model?: string | null
          input_tokens?: number
          output_tokens?: number
          cost_usd?: number | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_usage_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      api_keys: {
        Row: {
          id: string
          organization_id: string
          name: string
          prefix: string
          key_hash: string
          scopes: string[]
          last_used_at: string | null
          expires_at: string | null
          revoked_at: string | null
          created_by: string | null
          created_at: string
        }
        Insert: {
          id?: string
          organization_id: string
          name: string
          prefix: string
          key_hash: string
          scopes?: string[]
          last_used_at?: string | null
          expires_at?: string | null
          revoked_at?: string | null
          created_by?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          organization_id?: string
          name?: string
          prefix?: string
          key_hash?: string
          scopes?: string[]
          last_used_at?: string | null
          expires_at?: string | null
          revoked_at?: string | null
          created_by?: string | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "api_keys_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      automation_runs: {
        Row: {
          id: string
          organization_id: string
          automation_id: string
          automation_name: string
          booking_id: string | null
          dedupe_key: string
          status: Database["public"]["Enums"]["automation_run_status"]
          due_at: string
          executed_at: string
          reason: string | null
          results: Json
          created_at: string
        }
        Insert: {
          id?: string
          organization_id: string
          automation_id: string
          automation_name: string
          booking_id?: string | null
          dedupe_key: string
          status: Database["public"]["Enums"]["automation_run_status"]
          due_at: string
          executed_at?: string
          reason?: string | null
          results?: Json
          created_at?: string
        }
        Update: {
          id?: string
          organization_id?: string
          automation_id?: string
          automation_name?: string
          booking_id?: string | null
          dedupe_key?: string
          status?: Database["public"]["Enums"]["automation_run_status"]
          due_at?: string
          executed_at?: string
          reason?: string | null
          results?: Json
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "automation_runs_automation_id_fkey"
            columns: ["automation_id"]
            isOneToOne: false
            referencedRelation: "automations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "automation_runs_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "automation_runs_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      automations: {
        Row: {
          id: string
          organization_id: string
          name: string
          description: string | null
          enabled: boolean
          preset: string | null
          trigger: Json
          conditions: Json
          actions: Json
          property_ids: string[] | null
          active_since: string
          run_count: number
          last_run_at: string | null
          created_by: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          organization_id: string
          name: string
          description?: string | null
          enabled?: boolean
          preset?: string | null
          trigger: Json
          conditions?: Json
          actions?: Json
          property_ids?: string[] | null
          active_since?: string
          run_count?: number
          last_run_at?: string | null
          created_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          organization_id?: string
          name?: string
          description?: string | null
          enabled?: boolean
          preset?: string | null
          trigger?: Json
          conditions?: Json
          actions?: Json
          property_ids?: string[] | null
          active_since?: string
          run_count?: number
          last_run_at?: string | null
          created_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "automations_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      autopilot_settings: {
        Row: {
          id: string
          organization_id: string
          property_id: string | null
          mode: Database["public"]["Enums"]["autopilot_mode"]
          min_confidence: string
          reply_delay_minutes: number
          quiet_hours_start: string | null
          quiet_hours_end: string | null
          max_auto_replies_per_day: number
          share_access_info_days_before: number
          signature: string | null
          updated_by: string | null
          created_at: string
          updated_at: string
          topics: Json
          cleaning: Json
        }
        Insert: {
          id?: string
          organization_id: string
          property_id?: string | null
          mode?: Database["public"]["Enums"]["autopilot_mode"]
          min_confidence?: string
          reply_delay_minutes?: number
          quiet_hours_start?: string | null
          quiet_hours_end?: string | null
          max_auto_replies_per_day?: number
          share_access_info_days_before?: number
          signature?: string | null
          updated_by?: string | null
          created_at?: string
          updated_at?: string
          topics?: Json
          cleaning?: Json
        }
        Update: {
          id?: string
          organization_id?: string
          property_id?: string | null
          mode?: Database["public"]["Enums"]["autopilot_mode"]
          min_confidence?: string
          reply_delay_minutes?: number
          quiet_hours_start?: string | null
          quiet_hours_end?: string | null
          max_auto_replies_per_day?: number
          share_access_info_days_before?: number
          signature?: string | null
          updated_by?: string | null
          created_at?: string
          updated_at?: string
          topics?: Json
          cleaning?: Json
        }
        Relationships: [
          {
            foreignKeyName: "autopilot_settings_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "autopilot_settings_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
        ]
      }
      billing_offers: {
        Row: {
          id: string
          organization_id: string
          customer_name: string
          plan: Database["public"]["Enums"]["subscription_plan"]
          status: string
          pricing: string
          amount_minor: number
          billing_interval: string
          units: number
          direct_booking_fee_bps: number | null
          trial_days: number
          note: string | null
          valid_until: string | null
          stripe_price_id: string | null
          created_by: string | null
          created_at: string
          accepted_at: string | null
        }
        Insert: {
          id?: string
          organization_id: string
          customer_name: string
          plan: Database["public"]["Enums"]["subscription_plan"]
          status?: string
          pricing: string
          amount_minor: number
          billing_interval?: string
          units: number
          direct_booking_fee_bps?: number | null
          trial_days?: number
          note?: string | null
          valid_until?: string | null
          stripe_price_id?: string | null
          created_by?: string | null
          created_at?: string
          accepted_at?: string | null
        }
        Update: {
          id?: string
          organization_id?: string
          customer_name?: string
          plan?: Database["public"]["Enums"]["subscription_plan"]
          status?: string
          pricing?: string
          amount_minor?: number
          billing_interval?: string
          units?: number
          direct_booking_fee_bps?: number | null
          trial_days?: number
          note?: string | null
          valid_until?: string | null
          stripe_price_id?: string | null
          created_by?: string | null
          created_at?: string
          accepted_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "billing_offers_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      booking_conflicts: {
        Row: {
          id: string
          organization_id: string
          unit_id: string
          booking_a_id: string
          booking_b_id: string
          severity: string
          overlap_from: string
          overlap_to: string
          status: string
          detected_at: string
          resolved_at: string | null
          notified_at: string | null
        }
        Insert: {
          id?: string
          organization_id: string
          unit_id: string
          booking_a_id: string
          booking_b_id: string
          severity: string
          overlap_from: string
          overlap_to: string
          status?: string
          detected_at?: string
          resolved_at?: string | null
          notified_at?: string | null
        }
        Update: {
          id?: string
          organization_id?: string
          unit_id?: string
          booking_a_id?: string
          booking_b_id?: string
          severity?: string
          overlap_from?: string
          overlap_to?: string
          status?: string
          detected_at?: string
          resolved_at?: string | null
          notified_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "booking_conflicts_booking_a_id_fkey"
            columns: ["booking_a_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_conflicts_booking_b_id_fkey"
            columns: ["booking_b_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_conflicts_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_conflicts_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "units"
            referencedColumns: ["id"]
          },
        ]
      }
      booking_holds: {
        Row: {
          booking_id: string
          booking_code: string
          organization_id: string
          property_id: string
          site_slug: string
          check_in: string
          check_out: string
          status: string
          expires_at: string
          payment_id: string | null
          guest_name: string
          guest_email: string
          guest_phone: string | null
          guests: number
          lang: string
          ip_hash: string | null
          terms_accepted_at: string
          policy_id: string
          total_minor: number
          paid_minor: number
          currency: string
          quote: Json | null
          portal_token: string
          confirmation_sent_at: string | null
          host_notified_at: string | null
          refund_alert_at: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          booking_id: string
          booking_code: string
          organization_id: string
          property_id: string
          site_slug: string
          check_in: string
          check_out: string
          status?: string
          expires_at: string
          payment_id?: string | null
          guest_name: string
          guest_email: string
          guest_phone?: string | null
          guests?: number
          lang?: string
          ip_hash?: string | null
          terms_accepted_at: string
          policy_id: string
          total_minor?: number
          paid_minor?: number
          currency?: string
          quote?: Json | null
          portal_token: string
          confirmation_sent_at?: string | null
          host_notified_at?: string | null
          refund_alert_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          booking_id?: string
          booking_code?: string
          organization_id?: string
          property_id?: string
          site_slug?: string
          check_in?: string
          check_out?: string
          status?: string
          expires_at?: string
          payment_id?: string | null
          guest_name?: string
          guest_email?: string
          guest_phone?: string | null
          guests?: number
          lang?: string
          ip_hash?: string | null
          terms_accepted_at?: string
          policy_id?: string
          total_minor?: number
          paid_minor?: number
          currency?: string
          quote?: Json | null
          portal_token?: string
          confirmation_sent_at?: string | null
          host_notified_at?: string | null
          refund_alert_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "booking_holds_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: true
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_holds_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_holds_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
        ]
      }
      bookings: {
        Row: {
          id: string
          organization_id: string
          property_id: string
          unit_id: string
          guest_id: string | null
          rate_plan_id: string | null
          confirmation_code: string
          kind: Database["public"]["Enums"]["booking_kind"]
          status: Database["public"]["Enums"]["booking_status"]
          channel: Database["public"]["Enums"]["channel_id"]
          source: Database["public"]["Enums"]["booking_source"]
          external_ref: string | null
          check_in: string
          check_out: string
          nights: number | null
          stay: string | null
          arrival_time: string | null
          departure_time: string | null
          adults: number
          children: number
          infants: number
          pets: number
          currency: string
          accommodation_amount: number
          cleaning_fee: number
          extra_fees: number
          discount_amount: number
          tax_amount: number
          total_amount: number
          channel_commission: number
          payout_amount: number | null
          paid_amount: number
          security_deposit: number
          guest_note: string | null
          internal_note: string | null
          raw: Json | null
          booked_at: string
          confirmed_at: string | null
          cancelled_at: string | null
          cancellation_reason: string | null
          created_by: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          organization_id: string
          property_id: string
          unit_id: string
          guest_id?: string | null
          rate_plan_id?: string | null
          confirmation_code?: string
          kind?: Database["public"]["Enums"]["booking_kind"]
          status?: Database["public"]["Enums"]["booking_status"]
          channel?: Database["public"]["Enums"]["channel_id"]
          source?: Database["public"]["Enums"]["booking_source"]
          external_ref?: string | null
          check_in: string
          check_out: string
          nights?: never
          stay?: never
          arrival_time?: string | null
          departure_time?: string | null
          adults?: number
          children?: number
          infants?: number
          pets?: number
          currency?: string
          accommodation_amount?: number
          cleaning_fee?: number
          extra_fees?: number
          discount_amount?: number
          tax_amount?: number
          total_amount?: number
          channel_commission?: number
          payout_amount?: number | null
          paid_amount?: number
          security_deposit?: number
          guest_note?: string | null
          internal_note?: string | null
          raw?: Json | null
          booked_at?: string
          confirmed_at?: string | null
          cancelled_at?: string | null
          cancellation_reason?: string | null
          created_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          organization_id?: string
          property_id?: string
          unit_id?: string
          guest_id?: string | null
          rate_plan_id?: string | null
          confirmation_code?: string
          kind?: Database["public"]["Enums"]["booking_kind"]
          status?: Database["public"]["Enums"]["booking_status"]
          channel?: Database["public"]["Enums"]["channel_id"]
          source?: Database["public"]["Enums"]["booking_source"]
          external_ref?: string | null
          check_in?: string
          check_out?: string
          nights?: never
          stay?: never
          arrival_time?: string | null
          departure_time?: string | null
          adults?: number
          children?: number
          infants?: number
          pets?: number
          currency?: string
          accommodation_amount?: number
          cleaning_fee?: number
          extra_fees?: number
          discount_amount?: number
          tax_amount?: number
          total_amount?: number
          channel_commission?: number
          payout_amount?: number | null
          paid_amount?: number
          security_deposit?: number
          guest_note?: string | null
          internal_note?: string | null
          raw?: Json | null
          booked_at?: string
          confirmed_at?: string | null
          cancelled_at?: string | null
          cancellation_reason?: string | null
          created_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "bookings_guest_id_fkey"
            columns: ["guest_id"]
            isOneToOne: false
            referencedRelation: "guests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_rate_plan_id_fkey"
            columns: ["rate_plan_id"]
            isOneToOne: false
            referencedRelation: "rate_plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "units"
            referencedColumns: ["id"]
          },
        ]
      }
      cabin_settings: {
        Row: {
          property_id: string
          organization_id: string
          enabled: boolean
          plow_assignee: string
          plow_threshold_cm: number
          water_type: string
          frost_alert_c: number
          power_billing: string
          kwh_price: number
          included_kwh_per_night: number
          wood_stock: number
          wood_threshold: number
          wood_per_stay: number
          notes: string
          updated_at: string
        }
        Insert: {
          property_id: string
          organization_id: string
          enabled?: boolean
          plow_assignee?: string
          plow_threshold_cm?: number
          water_type?: string
          frost_alert_c?: number
          power_billing?: string
          kwh_price?: number
          included_kwh_per_night?: number
          wood_stock?: number
          wood_threshold?: number
          wood_per_stay?: number
          notes?: string
          updated_at?: string
        }
        Update: {
          property_id?: string
          organization_id?: string
          enabled?: boolean
          plow_assignee?: string
          plow_threshold_cm?: number
          water_type?: string
          frost_alert_c?: number
          power_billing?: string
          kwh_price?: number
          included_kwh_per_night?: number
          wood_stock?: number
          wood_threshold?: number
          wood_per_stay?: number
          notes?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "cabin_settings_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cabin_settings_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: true
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
        ]
      }
      cancellation_policy_settings: {
        Row: {
          id: string
          organization_id: string
          property_id: string | null
          policy_id: string
          updated_at: string
        }
        Insert: {
          id?: string
          organization_id: string
          property_id?: string | null
          policy_id: string
          updated_at?: string
        }
        Update: {
          id?: string
          organization_id?: string
          property_id?: string | null
          policy_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "cancellation_policy_settings_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cancellation_policy_settings_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
        ]
      }
      channel_connections: {
        Row: {
          id: string
          organization_id: string
          property_id: string | null
          unit_id: string
          provider: string
          channel: Database["public"]["Enums"]["channel_id"]
          enabled: boolean
          ical_import_url: string | null
          channex_property_id: string | null
          channex_room_type_id: string | null
          channex_rate_plan_id: string | null
          etag: string | null
          last_modified: string | null
          last_synced_at: string | null
          last_error: string | null
          created_at: string
          updated_at: string
          last_attempt_at: string | null
          consecutive_failures: number
          failure_notified_at: string | null
        }
        Insert: {
          id?: string
          organization_id: string
          property_id?: string | null
          unit_id: string
          provider: string
          channel: Database["public"]["Enums"]["channel_id"]
          enabled?: boolean
          ical_import_url?: string | null
          channex_property_id?: string | null
          channex_room_type_id?: string | null
          channex_rate_plan_id?: string | null
          etag?: string | null
          last_modified?: string | null
          last_synced_at?: string | null
          last_error?: string | null
          created_at?: string
          updated_at?: string
          last_attempt_at?: string | null
          consecutive_failures?: number
          failure_notified_at?: string | null
        }
        Update: {
          id?: string
          organization_id?: string
          property_id?: string | null
          unit_id?: string
          provider?: string
          channel?: Database["public"]["Enums"]["channel_id"]
          enabled?: boolean
          ical_import_url?: string | null
          channex_property_id?: string | null
          channex_room_type_id?: string | null
          channex_rate_plan_id?: string | null
          etag?: string | null
          last_modified?: string | null
          last_synced_at?: string | null
          last_error?: string | null
          created_at?: string
          updated_at?: string
          last_attempt_at?: string | null
          consecutive_failures?: number
          failure_notified_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "channel_connections_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "channel_connections_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "channel_connections_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "units"
            referencedColumns: ["id"]
          },
        ]
      }
      channel_external_events: {
        Row: {
          connection_id: string
          uid: string
          organization_id: string
          check_in: string
          check_out: string
          summary: string | null
          description: string | null
          kind: Database["public"]["Enums"]["booking_kind"]
          hash: string
          booking_id: string | null
          updated_at: string
        }
        Insert: {
          connection_id: string
          uid: string
          organization_id: string
          check_in: string
          check_out: string
          summary?: string | null
          description?: string | null
          kind?: Database["public"]["Enums"]["booking_kind"]
          hash: string
          booking_id?: string | null
          updated_at?: string
        }
        Update: {
          connection_id?: string
          uid?: string
          organization_id?: string
          check_in?: string
          check_out?: string
          summary?: string | null
          description?: string | null
          kind?: Database["public"]["Enums"]["booking_kind"]
          hash?: string
          booking_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "channel_external_events_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "channel_external_events_connection_id_fkey"
            columns: ["connection_id"]
            isOneToOne: false
            referencedRelation: "channel_connections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "channel_external_events_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      channel_sync_runs: {
        Row: {
          id: number
          organization_id: string
          connection_id: string
          provider: string
          started_at: string
          finished_at: string
          ok: boolean
          created_count: number
          updated_count: number
          cancelled_count: number
          conflict_count: number
          error: string | null
        }
        Insert: {
          id?: never
          organization_id: string
          connection_id: string
          provider: string
          started_at: string
          finished_at: string
          ok: boolean
          created_count?: number
          updated_count?: number
          cancelled_count?: number
          conflict_count?: number
          error?: string | null
        }
        Update: {
          id?: never
          organization_id?: string
          connection_id?: string
          provider?: string
          started_at?: string
          finished_at?: string
          ok?: boolean
          created_count?: number
          updated_count?: number
          cancelled_count?: number
          conflict_count?: number
          error?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "channel_sync_runs_connection_id_fkey"
            columns: ["connection_id"]
            isOneToOne: false
            referencedRelation: "channel_connections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "channel_sync_runs_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      cleaner_notifications: {
        Row: {
          id: string
          organization_id: string
          cleaner_id: string
          key: string
          kind: string
          version: string
          due_on: string | null
          snapshot: Json
          sent_at: string | null
          updated_at: string
        }
        Insert: {
          id?: string
          organization_id: string
          cleaner_id: string
          key: string
          kind: string
          version?: string
          due_on?: string | null
          snapshot?: Json
          sent_at?: string | null
          updated_at?: string
        }
        Update: {
          id?: string
          organization_id?: string
          cleaner_id?: string
          key?: string
          kind?: string
          version?: string
          due_on?: string | null
          snapshot?: Json
          sent_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "cleaner_notifications_cleaner_id_fkey"
            columns: ["cleaner_id"]
            isOneToOne: false
            referencedRelation: "cleaners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cleaner_notifications_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      cleaners: {
        Row: {
          id: string
          organization_id: string
          name: string
          email: string | null
          phone: string | null
          language: string
          active: boolean
          notify: boolean
          token_hash: string | null
          token_created_at: string | null
          token_last_used_at: string | null
          hourly_rate: number | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          organization_id: string
          name: string
          email?: string | null
          phone?: string | null
          language?: string
          active?: boolean
          notify?: boolean
          token_hash?: string | null
          token_created_at?: string | null
          token_last_used_at?: string | null
          hourly_rate?: number | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          organization_id?: string
          name?: string
          email?: string | null
          phone?: string | null
          language?: string
          active?: boolean
          notify?: boolean
          token_hash?: string | null
          token_created_at?: string | null
          token_last_used_at?: string | null
          hourly_rate?: number | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "cleaners_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      cleaning_messages: {
        Row: {
          id: string
          organization_id: string
          task_id: string | null
          property_id: string | null
          cleaner_id: string | null
          cleaner_name: string
          kind: string
          status: string
          language: string
          body: string
          body_host: string | null
          suggestion: string | null
          suggestion_host: string | null
          reply: string | null
          reply_by: string | null
          note: string | null
          dedupe_key: string | null
          created_at: string
          handled_at: string | null
        }
        Insert: {
          id?: string
          organization_id: string
          task_id?: string | null
          property_id?: string | null
          cleaner_id?: string | null
          cleaner_name?: string
          kind: string
          status: string
          language?: string
          body?: string
          body_host?: string | null
          suggestion?: string | null
          suggestion_host?: string | null
          reply?: string | null
          reply_by?: string | null
          note?: string | null
          dedupe_key?: string | null
          created_at?: string
          handled_at?: string | null
        }
        Update: {
          id?: string
          organization_id?: string
          task_id?: string | null
          property_id?: string | null
          cleaner_id?: string | null
          cleaner_name?: string
          kind?: string
          status?: string
          language?: string
          body?: string
          body_host?: string | null
          suggestion?: string | null
          suggestion_host?: string | null
          reply?: string | null
          reply_by?: string | null
          note?: string | null
          dedupe_key?: string | null
          created_at?: string
          handled_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cleaning_messages_cleaner_id_fkey"
            columns: ["cleaner_id"]
            isOneToOne: false
            referencedRelation: "cleaners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cleaning_messages_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cleaning_messages_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cleaning_messages_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      conversation_summaries: {
        Row: {
          conversation_id: string
          organization_id: string
          summary: string
          highlights: Json
          open_questions: Json
          message_count: number
          updated_at: string
        }
        Insert: {
          conversation_id: string
          organization_id: string
          summary: string
          highlights?: Json
          open_questions?: Json
          message_count?: number
          updated_at?: string
        }
        Update: {
          conversation_id?: string
          organization_id?: string
          summary?: string
          highlights?: Json
          open_questions?: Json
          message_count?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversation_summaries_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: true
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversation_summaries_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      conversations: {
        Row: {
          id: string
          organization_id: string
          booking_id: string | null
          guest_id: string | null
          property_id: string | null
          channel: Database["public"]["Enums"]["channel_id"]
          external_thread_id: string | null
          subject: string | null
          status: Database["public"]["Enums"]["conversation_status"]
          assigned_to: string | null
          ai_autopilot: boolean
          unread_count: number
          last_message_at: string | null
          last_message_preview: string | null
          created_at: string
          updated_at: string
          ai_skipped_message_id: string | null
        }
        Insert: {
          id?: string
          organization_id: string
          booking_id?: string | null
          guest_id?: string | null
          property_id?: string | null
          channel?: Database["public"]["Enums"]["channel_id"]
          external_thread_id?: string | null
          subject?: string | null
          status?: Database["public"]["Enums"]["conversation_status"]
          assigned_to?: string | null
          ai_autopilot?: boolean
          unread_count?: number
          last_message_at?: string | null
          last_message_preview?: string | null
          created_at?: string
          updated_at?: string
          ai_skipped_message_id?: string | null
        }
        Update: {
          id?: string
          organization_id?: string
          booking_id?: string | null
          guest_id?: string | null
          property_id?: string | null
          channel?: Database["public"]["Enums"]["channel_id"]
          external_thread_id?: string | null
          subject?: string | null
          status?: Database["public"]["Enums"]["conversation_status"]
          assigned_to?: string | null
          ai_autopilot?: boolean
          unread_count?: number
          last_message_at?: string | null
          last_message_preview?: string | null
          created_at?: string
          updated_at?: string
          ai_skipped_message_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "conversations_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_guest_id_fkey"
            columns: ["guest_id"]
            isOneToOne: false
            referencedRelation: "guests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
        ]
      }
      damage_protection_settings: {
        Row: {
          id: string
          organization_id: string
          property_id: string | null
          mode: string
          fee_minor: number
          deposit_minor: number
          hold_days_before: number
          release_days_after: number
          updated_at: string
        }
        Insert: {
          id?: string
          organization_id: string
          property_id?: string | null
          mode?: string
          fee_minor?: number
          deposit_minor?: number
          hold_days_before?: number
          release_days_after?: number
          updated_at?: string
        }
        Update: {
          id?: string
          organization_id?: string
          property_id?: string | null
          mode?: string
          fee_minor?: number
          deposit_minor?: number
          hold_days_before?: number
          release_days_after?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "damage_protection_settings_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "damage_protection_settings_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
        ]
      }
      deposit_holds: {
        Row: {
          id: string
          organization_id: string
          payment_id: string | null
          booking_id: string | null
          property_id: string | null
          status: string
          currency: string
          amount_minor: number
          captured_minor: number
          capture_reason: string | null
          guest_name: string
          property_name: string
          check_in: string
          check_out: string
          hold_on: string
          release_on: string
          held_at: string | null
          stripe_customer_id: string | null
          stripe_payment_method_id: string | null
          stripe_payment_intent_id: string | null
          last_error: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          organization_id: string
          payment_id?: string | null
          booking_id?: string | null
          property_id?: string | null
          status?: string
          currency: string
          amount_minor: number
          captured_minor?: number
          capture_reason?: string | null
          guest_name: string
          property_name: string
          check_in: string
          check_out: string
          hold_on: string
          release_on: string
          held_at?: string | null
          stripe_customer_id?: string | null
          stripe_payment_method_id?: string | null
          stripe_payment_intent_id?: string | null
          last_error?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          organization_id?: string
          payment_id?: string | null
          booking_id?: string | null
          property_id?: string | null
          status?: string
          currency?: string
          amount_minor?: number
          captured_minor?: number
          capture_reason?: string | null
          guest_name?: string
          property_name?: string
          check_in?: string
          check_out?: string
          hold_on?: string
          release_on?: string
          held_at?: string | null
          stripe_customer_id?: string | null
          stripe_payment_method_id?: string | null
          stripe_payment_intent_id?: string | null
          last_error?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "deposit_holds_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deposit_holds_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deposit_holds_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "payments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deposit_holds_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
        ]
      }
      expenses: {
        Row: {
          id: string
          organization_id: string
          property_id: string | null
          booking_id: string | null
          task_id: string | null
          category: Database["public"]["Enums"]["expense_category"]
          description: string
          amount: number
          vat_amount: number
          currency: string
          incurred_on: string
          vendor: string | null
          receipt_url: string | null
          billable_to_owner: boolean
          created_by: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          organization_id: string
          property_id?: string | null
          booking_id?: string | null
          task_id?: string | null
          category?: Database["public"]["Enums"]["expense_category"]
          description: string
          amount: number
          vat_amount?: number
          currency?: string
          incurred_on?: string
          vendor?: string | null
          receipt_url?: string | null
          billable_to_owner?: boolean
          created_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          organization_id?: string
          property_id?: string | null
          booking_id?: string | null
          task_id?: string | null
          category?: Database["public"]["Enums"]["expense_category"]
          description?: string
          amount?: number
          vat_amount?: number
          currency?: string
          incurred_on?: string
          vendor?: string | null
          receipt_url?: string | null
          billable_to_owner?: boolean
          created_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "expenses_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expenses_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expenses_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expenses_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      gdpr_requests: {
        Row: {
          id: string
          organization_id: string
          kind: string
          guest_id: string | null
          requested_by: string | null
          requested_by_email: string | null
          details: Json
          created_at: string
        }
        Insert: {
          id?: string
          organization_id: string
          kind: string
          guest_id?: string | null
          requested_by?: string | null
          requested_by_email?: string | null
          details?: Json
          created_at?: string
        }
        Update: {
          id?: string
          organization_id?: string
          kind?: string
          guest_id?: string | null
          requested_by?: string | null
          requested_by_email?: string | null
          details?: Json
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "gdpr_requests_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      guest_verifications: {
        Row: {
          id: string
          organization_id: string
          booking_id: string
          token: string
          status: Database["public"]["Enums"]["id_status"]
          method: Database["public"]["Enums"]["id_method"] | null
          expected_name: string
          verified_name: string | null
          birthdate: string | null
          age_at_check_in: number | null
          name_matches: boolean | null
          subject_hash: string | null
          pending: Json | null
          note: string | null
          error: string | null
          created_at: string
          verified_at: string | null
          expires_at: string
        }
        Insert: {
          id?: string
          organization_id: string
          booking_id: string
          token: string
          status?: Database["public"]["Enums"]["id_status"]
          method?: Database["public"]["Enums"]["id_method"] | null
          expected_name?: string
          verified_name?: string | null
          birthdate?: string | null
          age_at_check_in?: number | null
          name_matches?: boolean | null
          subject_hash?: string | null
          pending?: Json | null
          note?: string | null
          error?: string | null
          created_at?: string
          verified_at?: string | null
          expires_at: string
        }
        Update: {
          id?: string
          organization_id?: string
          booking_id?: string
          token?: string
          status?: Database["public"]["Enums"]["id_status"]
          method?: Database["public"]["Enums"]["id_method"] | null
          expected_name?: string
          verified_name?: string | null
          birthdate?: string | null
          age_at_check_in?: number | null
          name_matches?: boolean | null
          subject_hash?: string | null
          pending?: Json | null
          note?: string | null
          error?: string | null
          created_at?: string
          verified_at?: string | null
          expires_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "guest_verifications_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "guest_verifications_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      guests: {
        Row: {
          id: string
          organization_id: string
          first_name: string | null
          last_name: string | null
          full_name: string | null
          email: string | null
          phone: string | null
          country: string | null
          language: string | null
          city: string | null
          date_of_birth: string | null
          id_document_verified: boolean
          notes: string | null
          tags: string[]
          marketing_consent: boolean
          is_blocked: boolean
          created_at: string
          updated_at: string
          anonymized_at: string | null
        }
        Insert: {
          id?: string
          organization_id: string
          first_name?: string | null
          last_name?: string | null
          full_name?: never
          email?: string | null
          phone?: string | null
          country?: string | null
          language?: string | null
          city?: string | null
          date_of_birth?: string | null
          id_document_verified?: boolean
          notes?: string | null
          tags?: string[]
          marketing_consent?: boolean
          is_blocked?: boolean
          created_at?: string
          updated_at?: string
          anonymized_at?: string | null
        }
        Update: {
          id?: string
          organization_id?: string
          first_name?: string | null
          last_name?: string | null
          full_name?: never
          email?: string | null
          phone?: string | null
          country?: string | null
          language?: string | null
          city?: string | null
          date_of_birth?: string | null
          id_document_verified?: boolean
          notes?: string | null
          tags?: string[]
          marketing_consent?: boolean
          is_blocked?: boolean
          created_at?: string
          updated_at?: string
          anonymized_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "guests_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      guidebooks: {
        Row: {
          id: string
          organization_id: string
          property_id: string
          title: string
          intro: string | null
          cover_image_url: string | null
          language: string
          facts: Json
          sections: Json
          published: boolean
          share_token: string
          view_count: number
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          organization_id: string
          property_id: string
          title: string
          intro?: string | null
          cover_image_url?: string | null
          language?: string
          facts?: Json
          sections?: Json
          published?: boolean
          share_token?: string
          view_count?: number
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          organization_id?: string
          property_id?: string
          title?: string
          intro?: string | null
          cover_image_url?: string | null
          language?: string
          facts?: Json
          sections?: Json
          published?: boolean
          share_token?: string
          view_count?: number
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "guidebooks_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "guidebooks_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: true
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
        ]
      }
      ical_export_tokens: {
        Row: {
          id: string
          organization_id: string
          unit_id: string
          connection_id: string | null
          token: string
          label: string | null
          exclude_channel: Database["public"]["Enums"]["channel_id"] | null
          created_at: string
          revoked_at: string | null
        }
        Insert: {
          id?: string
          organization_id: string
          unit_id: string
          connection_id?: string | null
          token?: string
          label?: string | null
          exclude_channel?: Database["public"]["Enums"]["channel_id"] | null
          created_at?: string
          revoked_at?: string | null
        }
        Update: {
          id?: string
          organization_id?: string
          unit_id?: string
          connection_id?: string | null
          token?: string
          label?: string | null
          exclude_channel?: Database["public"]["Enums"]["channel_id"] | null
          created_at?: string
          revoked_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ical_export_tokens_connection_id_fkey"
            columns: ["connection_id"]
            isOneToOne: false
            referencedRelation: "channel_connections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ical_export_tokens_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ical_export_tokens_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "units"
            referencedColumns: ["id"]
          },
        ]
      }
      id_settings: {
        Row: {
          organization_id: string
          require_before_code: boolean
          min_age: number
          updated_at: string
        }
        Insert: {
          organization_id: string
          require_before_code?: boolean
          min_age?: number
          updated_at?: string
        }
        Update: {
          organization_id?: string
          require_before_code?: boolean
          min_age?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "id_settings_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: true
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      inbox_routes: {
        Row: {
          id: string
          organization_id: string
          property_id: string | null
          medium: Database["public"]["Enums"]["message_medium"]
          address: string
          enabled: boolean
          created_at: string
        }
        Insert: {
          id?: string
          organization_id: string
          property_id?: string | null
          medium: Database["public"]["Enums"]["message_medium"]
          address: string
          enabled?: boolean
          created_at?: string
        }
        Update: {
          id?: string
          organization_id?: string
          property_id?: string | null
          medium?: Database["public"]["Enums"]["message_medium"]
          address?: string
          enabled?: boolean
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "inbox_routes_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inbox_routes_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
        ]
      }
      invoice_lines: {
        Row: {
          id: string
          invoice_id: string
          organization_id: string
          position: number
          description: string
          quantity: number
          unit_net_minor: number
          net_minor: number
          vat_rate: number
          vat_minor: number
          gross_minor: number
        }
        Insert: {
          id?: string
          invoice_id: string
          organization_id: string
          position: number
          description: string
          quantity?: number
          unit_net_minor: number
          net_minor: number
          vat_rate: number
          vat_minor: number
          gross_minor: number
        }
        Update: {
          id?: string
          invoice_id?: string
          organization_id?: string
          position?: number
          description?: string
          quantity?: number
          unit_net_minor?: number
          net_minor?: number
          vat_rate?: number
          vat_minor?: number
          gross_minor?: number
        }
        Relationships: [
          {
            foreignKeyName: "invoice_lines_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoice_lines_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      invoices: {
        Row: {
          id: string
          organization_id: string
          payment_id: string | null
          booking_id: string | null
          kind: Database["public"]["Enums"]["invoice_kind"]
          credits_invoice_id: string | null
          number: string
          issue_date: string
          due_date: string | null
          currency: string
          seller: Json
          buyer: Json
          net_minor: number
          vat_minor: number
          gross_minor: number
          vat_by_rate: Json
          vat_label: string
          paid_minor: number
          note: string | null
          created_at: string
        }
        Insert: {
          id?: string
          organization_id: string
          payment_id?: string | null
          booking_id?: string | null
          kind: Database["public"]["Enums"]["invoice_kind"]
          credits_invoice_id?: string | null
          number: string
          issue_date?: string
          due_date?: string | null
          currency: string
          seller: Json
          buyer: Json
          net_minor: number
          vat_minor: number
          gross_minor: number
          vat_by_rate: Json
          vat_label?: string
          paid_minor?: number
          note?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          organization_id?: string
          payment_id?: string | null
          booking_id?: string | null
          kind?: Database["public"]["Enums"]["invoice_kind"]
          credits_invoice_id?: string | null
          number?: string
          issue_date?: string
          due_date?: string | null
          currency?: string
          seller?: Json
          buyer?: Json
          net_minor?: number
          vat_minor?: number
          gross_minor?: number
          vat_by_rate?: Json
          vat_label?: string
          paid_minor?: number
          note?: string | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "invoices_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_credits_invoice_id_fkey"
            columns: ["credits_invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "payments"
            referencedColumns: ["id"]
          },
        ]
      }
      leads: {
        Row: {
          id: string
          kind: string
          name: string
          email: string
          phone: string | null
          company: string | null
          units: number | null
          topic: string | null
          message: string | null
          meta: Json
          locale: string | null
          status: string
          created_at: string
          note: string | null
          updated_at: string | null
        }
        Insert: {
          id?: string
          kind: string
          name: string
          email: string
          phone?: string | null
          company?: string | null
          units?: number | null
          topic?: string | null
          message?: string | null
          meta?: Json
          locale?: string | null
          status?: string
          created_at?: string
          note?: string | null
          updated_at?: string | null
        }
        Update: {
          id?: string
          kind?: string
          name?: string
          email?: string
          phone?: string | null
          company?: string | null
          units?: number | null
          topic?: string | null
          message?: string | null
          meta?: Json
          locale?: string | null
          status?: string
          created_at?: string
          note?: string | null
          updated_at?: string | null
        }
        Relationships: [
        ]
      }
      local_levy_rules: {
        Row: {
          id: string
          organization_id: string
          name: string
          municipality_code: string | null
          property_ids: string[]
          kind: string
          value: number
          valid_from: string
          valid_to: string | null
          max_nights: number | null
          created_by: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          organization_id: string
          name: string
          municipality_code?: string | null
          property_ids?: string[]
          kind?: string
          value: number
          valid_from: string
          valid_to?: string | null
          max_nights?: number | null
          created_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          organization_id?: string
          name?: string
          municipality_code?: string | null
          property_ids?: string[]
          kind?: string
          value?: number
          valid_from?: string
          valid_to?: string | null
          max_nights?: number | null
          created_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "local_levy_rules_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      lock_access_codes: {
        Row: {
          id: string
          organization_id: string
          lock_id: string
          booking_id: string | null
          task_id: string | null
          kind: Database["public"]["Enums"]["lock_code_kind"]
          name: string
          code: string
          starts_at: string
          ends_at: string
          status: Database["public"]["Enums"]["lock_code_status"]
          external_id: string | null
          error: string | null
          sent_at: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          organization_id: string
          lock_id: string
          booking_id?: string | null
          task_id?: string | null
          kind: Database["public"]["Enums"]["lock_code_kind"]
          name: string
          code?: string
          starts_at: string
          ends_at: string
          status?: Database["public"]["Enums"]["lock_code_status"]
          external_id?: string | null
          error?: string | null
          sent_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          organization_id?: string
          lock_id?: string
          booking_id?: string | null
          task_id?: string | null
          kind?: Database["public"]["Enums"]["lock_code_kind"]
          name?: string
          code?: string
          starts_at?: string
          ends_at?: string
          status?: Database["public"]["Enums"]["lock_code_status"]
          external_id?: string | null
          error?: string | null
          sent_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lock_access_codes_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lock_access_codes_lock_id_fkey"
            columns: ["lock_id"]
            isOneToOne: false
            referencedRelation: "smart_locks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lock_access_codes_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lock_access_codes_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      lock_settings: {
        Row: {
          organization_id: string
          auto_codes: boolean
          horizon_days: number
          early_minutes: number
          late_minutes: number
          cleaner_codes: boolean
          updated_at: string
        }
        Insert: {
          organization_id: string
          auto_codes?: boolean
          horizon_days?: number
          early_minutes?: number
          late_minutes?: number
          cleaner_codes?: boolean
          updated_at?: string
        }
        Update: {
          organization_id?: string
          auto_codes?: boolean
          horizon_days?: number
          early_minutes?: number
          late_minutes?: number
          cleaner_codes?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lock_settings_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: true
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      message_templates: {
        Row: {
          id: string
          organization_id: string
          name: string
          trigger: Database["public"]["Enums"]["template_trigger"]
          offset_minutes: number
          send_time: string | null
          channels: Database["public"]["Enums"]["channel_id"][] | null
          property_ids: string[] | null
          language: string
          subject: string | null
          body: string
          use_ai_personalization: boolean
          enabled: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          organization_id: string
          name: string
          trigger?: Database["public"]["Enums"]["template_trigger"]
          offset_minutes?: number
          send_time?: string | null
          channels?: Database["public"]["Enums"]["channel_id"][] | null
          property_ids?: string[] | null
          language?: string
          subject?: string | null
          body: string
          use_ai_personalization?: boolean
          enabled?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          organization_id?: string
          name?: string
          trigger?: Database["public"]["Enums"]["template_trigger"]
          offset_minutes?: number
          send_time?: string | null
          channels?: Database["public"]["Enums"]["channel_id"][] | null
          property_ids?: string[] | null
          language?: string
          subject?: string | null
          body?: string
          use_ai_personalization?: boolean
          enabled?: boolean
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_templates_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          id: string
          organization_id: string
          conversation_id: string
          direction: Database["public"]["Enums"]["message_direction"]
          sender_type: Database["public"]["Enums"]["message_sender"]
          sender_user_id: string | null
          medium: Database["public"]["Enums"]["message_medium"]
          status: Database["public"]["Enums"]["message_status"]
          body: string
          language: string | null
          translated_body: string | null
          attachments: Json
          ai_generated: boolean
          ai_confidence: number | null
          template_id: string | null
          external_message_id: string | null
          scheduled_for: string | null
          sent_at: string | null
          read_at: string | null
          error: string | null
          created_at: string
          ai_topic: string | null
        }
        Insert: {
          id?: string
          organization_id: string
          conversation_id: string
          direction: Database["public"]["Enums"]["message_direction"]
          sender_type: Database["public"]["Enums"]["message_sender"]
          sender_user_id?: string | null
          medium?: Database["public"]["Enums"]["message_medium"]
          status?: Database["public"]["Enums"]["message_status"]
          body: string
          language?: string | null
          translated_body?: string | null
          attachments?: Json
          ai_generated?: boolean
          ai_confidence?: number | null
          template_id?: string | null
          external_message_id?: string | null
          scheduled_for?: string | null
          sent_at?: string | null
          read_at?: string | null
          error?: string | null
          created_at?: string
          ai_topic?: string | null
        }
        Update: {
          id?: string
          organization_id?: string
          conversation_id?: string
          direction?: Database["public"]["Enums"]["message_direction"]
          sender_type?: Database["public"]["Enums"]["message_sender"]
          sender_user_id?: string | null
          medium?: Database["public"]["Enums"]["message_medium"]
          status?: Database["public"]["Enums"]["message_status"]
          body?: string
          language?: string | null
          translated_body?: string | null
          attachments?: Json
          ai_generated?: boolean
          ai_confidence?: number | null
          template_id?: string | null
          external_message_id?: string | null
          scheduled_for?: string | null
          sent_at?: string | null
          read_at?: string | null
          error?: string | null
          created_at?: string
          ai_topic?: string | null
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
            foreignKeyName: "messages_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_template_fk"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "message_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      meter_readings: {
        Row: {
          id: string
          organization_id: string
          property_id: string
          booking_id: string | null
          phase: string
          kwh: number
          read_at: string
          read_by: string
          photo_path: string | null
        }
        Insert: {
          id?: string
          organization_id: string
          property_id: string
          booking_id?: string | null
          phase: string
          kwh: number
          read_at?: string
          read_by: string
          photo_path?: string | null
        }
        Update: {
          id?: string
          organization_id?: string
          property_id?: string
          booking_id?: string | null
          phase?: string
          kwh?: number
          read_at?: string
          read_by?: string
          photo_path?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "meter_readings_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meter_readings_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meter_readings_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          id: string
          organization_id: string
          user_id: string | null
          recipient: string
          via: string
          title: string
          body: string
          link: string | null
          booking_id: string | null
          property_id: string | null
          automation_id: string | null
          status: string
          read_at: string | null
          created_at: string
        }
        Insert: {
          id?: string
          organization_id: string
          user_id?: string | null
          recipient: string
          via?: string
          title: string
          body: string
          link?: string | null
          booking_id?: string | null
          property_id?: string | null
          automation_id?: string | null
          status?: string
          read_at?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          organization_id?: string
          user_id?: string | null
          recipient?: string
          via?: string
          title?: string
          body?: string
          link?: string | null
          booking_id?: string | null
          property_id?: string | null
          automation_id?: string | null
          status?: string
          read_at?: string | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_automation_id_fkey"
            columns: ["automation_id"]
            isOneToOne: false
            referencedRelation: "automations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_invitations: {
        Row: {
          id: string
          organization_id: string
          email: string
          role: Database["public"]["Enums"]["org_role"]
          token: string
          invited_by: string | null
          expires_at: string
          accepted_at: string | null
          created_at: string
        }
        Insert: {
          id?: string
          organization_id: string
          email: string
          role?: Database["public"]["Enums"]["org_role"]
          token?: string
          invited_by?: string | null
          expires_at?: string
          accepted_at?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          organization_id?: string
          email?: string
          role?: Database["public"]["Enums"]["org_role"]
          token?: string
          invited_by?: string | null
          expires_at?: string
          accepted_at?: string | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "organization_invitations_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_members: {
        Row: {
          id: string
          organization_id: string
          user_id: string
          role: Database["public"]["Enums"]["org_role"]
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          organization_id: string
          user_id: string
          role?: Database["public"]["Enums"]["org_role"]
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          organization_id?: string
          user_id?: string
          role?: Database["public"]["Enums"]["org_role"]
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "organization_members_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organizations: {
        Row: {
          id: string
          name: string
          slug: string
          org_number: string | null
          vat_registered: boolean
          country: string
          currency: string
          timezone: string
          locale: string
          email: string | null
          phone: string | null
          address_line1: string | null
          postal_code: string | null
          city: string | null
          logo_url: string | null
          plan: Database["public"]["Enums"]["subscription_plan"]
          trial_ends_at: string | null
          settings: Json
          created_by: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          name: string
          slug: string
          org_number?: string | null
          vat_registered?: boolean
          country?: string
          currency?: string
          timezone?: string
          locale?: string
          email?: string | null
          phone?: string | null
          address_line1?: string | null
          postal_code?: string | null
          city?: string | null
          logo_url?: string | null
          plan?: Database["public"]["Enums"]["subscription_plan"]
          trial_ends_at?: string | null
          settings?: Json
          created_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          name?: string
          slug?: string
          org_number?: string | null
          vat_registered?: boolean
          country?: string
          currency?: string
          timezone?: string
          locale?: string
          email?: string | null
          phone?: string | null
          address_line1?: string | null
          postal_code?: string | null
          city?: string | null
          logo_url?: string | null
          plan?: Database["public"]["Enums"]["subscription_plan"]
          trial_ends_at?: string | null
          settings?: Json
          created_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
        ]
      }
      owner_agreements: {
        Row: {
          id: string
          organization_id: string
          owner_id: string
          valid_from: string
          valid_to: string | null
          model: string
          commission_percent: number
          commission_base: string
          cleaning_fee_to: string
          channel_fees_borne_by: string
          expense_markup_percent: number
          monthly_fee: number
          recognition: string
          payout_day: number
          notes: string | null
          created_by: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          organization_id: string
          owner_id: string
          valid_from?: string
          valid_to?: string | null
          model?: string
          commission_percent?: number
          commission_base?: string
          cleaning_fee_to?: string
          channel_fees_borne_by?: string
          expense_markup_percent?: number
          monthly_fee?: number
          recognition?: string
          payout_day?: number
          notes?: string | null
          created_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          organization_id?: string
          owner_id?: string
          valid_from?: string
          valid_to?: string | null
          model?: string
          commission_percent?: number
          commission_base?: string
          cleaning_fee_to?: string
          channel_fees_borne_by?: string
          expense_markup_percent?: number
          monthly_fee?: number
          recognition?: string
          payout_day?: number
          notes?: string | null
          created_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "owner_agreements_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "owner_agreements_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "owners"
            referencedColumns: ["id"]
          },
        ]
      }
      owner_statements: {
        Row: {
          id: string
          organization_id: string
          owner_id: string
          period_start: string
          period_end: string
          status: Database["public"]["Enums"]["owner_statement_status"]
          currency: string
          revenue: number
          channel_fees: number
          commission: number
          commission_vat: number
          monthly_fee: number
          expenses: number
          payout: number
          payout_date: string | null
          snapshot: Json | null
          approved_at: string | null
          approved_by: string | null
          sent_at: string | null
          paid_at: string | null
          pdf_path: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          organization_id: string
          owner_id: string
          period_start: string
          period_end: string
          status?: Database["public"]["Enums"]["owner_statement_status"]
          currency?: string
          revenue?: number
          channel_fees?: number
          commission?: number
          commission_vat?: number
          monthly_fee?: number
          expenses?: number
          payout?: number
          payout_date?: string | null
          snapshot?: Json | null
          approved_at?: string | null
          approved_by?: string | null
          sent_at?: string | null
          paid_at?: string | null
          pdf_path?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          organization_id?: string
          owner_id?: string
          period_start?: string
          period_end?: string
          status?: Database["public"]["Enums"]["owner_statement_status"]
          currency?: string
          revenue?: number
          channel_fees?: number
          commission?: number
          commission_vat?: number
          monthly_fee?: number
          expenses?: number
          payout?: number
          payout_date?: string | null
          snapshot?: Json | null
          approved_at?: string | null
          approved_by?: string | null
          sent_at?: string | null
          paid_at?: string | null
          pdf_path?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "owner_statements_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "owner_statements_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "owners"
            referencedColumns: ["id"]
          },
        ]
      }
      owners: {
        Row: {
          id: string
          organization_id: string
          name: string
          email: string | null
          phone: string | null
          bank_account: string | null
          commission_percent: number | null
          user_id: string | null
          notes: string | null
          created_at: string
          updated_at: string
          kind: string
          org_number: string | null
          address: string | null
          vat_registered: boolean
          portal_access: boolean
          portal_invited_at: string | null
          archived_at: string | null
        }
        Insert: {
          id?: string
          organization_id: string
          name: string
          email?: string | null
          phone?: string | null
          bank_account?: string | null
          commission_percent?: number | null
          user_id?: string | null
          notes?: string | null
          created_at?: string
          updated_at?: string
          kind?: string
          org_number?: string | null
          address?: string | null
          vat_registered?: boolean
          portal_access?: boolean
          portal_invited_at?: string | null
          archived_at?: string | null
        }
        Update: {
          id?: string
          organization_id?: string
          name?: string
          email?: string | null
          phone?: string | null
          bank_account?: string | null
          commission_percent?: number | null
          user_id?: string | null
          notes?: string | null
          created_at?: string
          updated_at?: string
          kind?: string
          org_number?: string | null
          address?: string | null
          vat_registered?: boolean
          portal_access?: boolean
          portal_invited_at?: string | null
          archived_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "owners_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_accounts: {
        Row: {
          organization_id: string
          legal_name: string | null
          bank_account: string | null
          prices_include_vat: boolean
          stripe_account_id: string | null
          stripe_charges_enabled: boolean
          vipps_msn: string | null
          invoice_prefix: string
          next_invoice_number: number
          created_at: string
          updated_at: string
          swish_payee_alias: string | null
          org_number: string | null
          address: string | null
          email: string | null
          municipality_code: string | null
        }
        Insert: {
          organization_id: string
          legal_name?: string | null
          bank_account?: string | null
          prices_include_vat?: boolean
          stripe_account_id?: string | null
          stripe_charges_enabled?: boolean
          vipps_msn?: string | null
          invoice_prefix?: string
          next_invoice_number?: number
          created_at?: string
          updated_at?: string
          swish_payee_alias?: string | null
          org_number?: string | null
          address?: string | null
          email?: string | null
          municipality_code?: string | null
        }
        Update: {
          organization_id?: string
          legal_name?: string | null
          bank_account?: string | null
          prices_include_vat?: boolean
          stripe_account_id?: string | null
          stripe_charges_enabled?: boolean
          vipps_msn?: string | null
          invoice_prefix?: string
          next_invoice_number?: number
          created_at?: string
          updated_at?: string
          swish_payee_alias?: string | null
          org_number?: string | null
          address?: string | null
          email?: string | null
          municipality_code?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payment_accounts_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: true
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_events: {
        Row: {
          id: string
          organization_id: string | null
          payment_id: string | null
          provider: Database["public"]["Enums"]["payment_provider"]
          type: string
          external_id: string
          payload: Json
          received_at: string
          processed_at: string | null
        }
        Insert: {
          id?: string
          organization_id?: string | null
          payment_id?: string | null
          provider: Database["public"]["Enums"]["payment_provider"]
          type: string
          external_id: string
          payload: Json
          received_at?: string
          processed_at?: string | null
        }
        Update: {
          id?: string
          organization_id?: string | null
          payment_id?: string | null
          provider?: Database["public"]["Enums"]["payment_provider"]
          type?: string
          external_id?: string
          payload?: Json
          received_at?: string
          processed_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payment_events_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_events_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "payments"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          id: string
          organization_id: string
          booking_id: string | null
          property_id: string | null
          provider: Database["public"]["Enums"]["payment_provider"] | null
          status: Database["public"]["Enums"]["payment_status"]
          currency: string
          amount_minor: number
          authorized_minor: number
          captured_minor: number
          refunded_minor: number
          application_fee_minor: number
          description: string
          guest_name: string
          guest_email: string | null
          guest_phone: string | null
          stay: Json
          quote: Json
          provider_reference: string | null
          provider_payment_id: string | null
          redirect_url: string | null
          expires_at: string | null
          paid_at: string | null
          created_by: string | null
          created_at: string
          updated_at: string
          cancellation_policy_id: string | null
          protection: Json | null
          guest_lang: string | null
          send_receipt: boolean
          receipt_sent_at: string | null
          stripe_customer_id: string | null
          stripe_payment_method_id: string | null
        }
        Insert: {
          id?: string
          organization_id: string
          booking_id?: string | null
          property_id?: string | null
          provider?: Database["public"]["Enums"]["payment_provider"] | null
          status?: Database["public"]["Enums"]["payment_status"]
          currency: string
          amount_minor: number
          authorized_minor?: number
          captured_minor?: number
          refunded_minor?: number
          application_fee_minor?: number
          description: string
          guest_name: string
          guest_email?: string | null
          guest_phone?: string | null
          stay: Json
          quote: Json
          provider_reference?: string | null
          provider_payment_id?: string | null
          redirect_url?: string | null
          expires_at?: string | null
          paid_at?: string | null
          created_by?: string | null
          created_at?: string
          updated_at?: string
          cancellation_policy_id?: string | null
          protection?: Json | null
          guest_lang?: string | null
          send_receipt?: boolean
          receipt_sent_at?: string | null
          stripe_customer_id?: string | null
          stripe_payment_method_id?: string | null
        }
        Update: {
          id?: string
          organization_id?: string
          booking_id?: string | null
          property_id?: string | null
          provider?: Database["public"]["Enums"]["payment_provider"] | null
          status?: Database["public"]["Enums"]["payment_status"]
          currency?: string
          amount_minor?: number
          authorized_minor?: number
          captured_minor?: number
          refunded_minor?: number
          application_fee_minor?: number
          description?: string
          guest_name?: string
          guest_email?: string | null
          guest_phone?: string | null
          stay?: Json
          quote?: Json
          provider_reference?: string | null
          provider_payment_id?: string | null
          redirect_url?: string | null
          expires_at?: string | null
          paid_at?: string | null
          created_by?: string | null
          created_at?: string
          updated_at?: string
          cancellation_policy_id?: string | null
          protection?: Json | null
          guest_lang?: string | null
          send_receipt?: boolean
          receipt_sent_at?: string | null
          stripe_customer_id?: string | null
          stripe_payment_method_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payments_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
        ]
      }
      price_suggestions: {
        Row: {
          id: string
          organization_id: string
          unit_id: string
          date: string
          current_price: number | null
          suggested_price: number
          suggested_min_stay: number | null
          currency: string
          source: string
          reasons: string[]
          status: Database["public"]["Enums"]["price_suggestion_status"]
          decided_by: string | null
          decided_at: string | null
          created_at: string
        }
        Insert: {
          id?: string
          organization_id: string
          unit_id: string
          date: string
          current_price?: number | null
          suggested_price: number
          suggested_min_stay?: number | null
          currency?: string
          source?: string
          reasons?: string[]
          status?: Database["public"]["Enums"]["price_suggestion_status"]
          decided_by?: string | null
          decided_at?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          organization_id?: string
          unit_id?: string
          date?: string
          current_price?: number | null
          suggested_price?: number
          suggested_min_stay?: number | null
          currency?: string
          source?: string
          reasons?: string[]
          status?: Database["public"]["Enums"]["price_suggestion_status"]
          decided_by?: string | null
          decided_at?: string | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "price_suggestions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "price_suggestions_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "units"
            referencedColumns: ["id"]
          },
        ]
      }
      pricing_events: {
        Row: {
          id: string
          organization_id: string
          property_id: string | null
          name: string
          starts_on: string
          ends_on: string
          adjust_pct: number
          created_by: string | null
          created_at: string
        }
        Insert: {
          id?: string
          organization_id: string
          property_id?: string | null
          name: string
          starts_on: string
          ends_on: string
          adjust_pct: number
          created_by?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          organization_id?: string
          property_id?: string | null
          name?: string
          starts_on?: string
          ends_on?: string
          adjust_pct?: number
          created_by?: string | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pricing_events_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pricing_events_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
        ]
      }
      pricing_settings: {
        Row: {
          unit_id: string
          organization_id: string
          mode: Database["public"]["Enums"]["pricing_mode"]
          use_ai: boolean
          min_price: number | null
          max_price: number | null
          rules: Json
          last_run_at: string | null
          updated_by: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          unit_id: string
          organization_id: string
          mode?: Database["public"]["Enums"]["pricing_mode"]
          use_ai?: boolean
          min_price?: number | null
          max_price?: number | null
          rules?: Json
          last_run_at?: string | null
          updated_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          unit_id?: string
          organization_id?: string
          mode?: Database["public"]["Enums"]["pricing_mode"]
          use_ai?: boolean
          min_price?: number | null
          max_price?: number | null
          rules?: Json
          last_run_at?: string | null
          updated_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pricing_settings_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pricing_settings_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: true
            referencedRelation: "units"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          id: string
          email: string | null
          full_name: string | null
          avatar_url: string | null
          phone: string | null
          locale: string
          default_organization_id: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id: string
          email?: string | null
          full_name?: string | null
          avatar_url?: string | null
          phone?: string | null
          locale?: string
          default_organization_id?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          email?: string | null
          full_name?: string | null
          avatar_url?: string | null
          phone?: string | null
          locale?: string
          default_organization_id?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_default_organization_id_fkey"
            columns: ["default_organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      properties: {
        Row: {
          id: string
          organization_id: string
          owner_id: string | null
          name: string
          internal_name: string | null
          type: Database["public"]["Enums"]["property_type"]
          status: Database["public"]["Enums"]["property_status"]
          description: string | null
          address_line1: string | null
          address_line2: string | null
          postal_code: string | null
          city: string | null
          region: string | null
          country: string
          latitude: number | null
          longitude: number | null
          municipality_code: string | null
          timezone: string
          max_guests: number
          bedrooms: number
          beds: number
          bathrooms: number
          size_m2: number | null
          check_in_time: string
          check_out_time: string
          min_nights: number
          currency: string
          base_price: number | null
          weekend_price: number | null
          cleaning_fee: number
          security_deposit: number
          extra_guest_fee: number
          extra_guest_after: number | null
          amenities: string[]
          house_rules: string | null
          pets_allowed: boolean
          smoking_allowed: boolean
          events_allowed: boolean
          wifi_name: string | null
          wifi_password: string | null
          access_instructions: string | null
          parking_info: string | null
          guidebook: Json
          cover_image_url: string | null
          tags: string[]
          created_at: string
          updated_at: string
          registration_number: string | null
          municipality: string | null
        }
        Insert: {
          id?: string
          organization_id: string
          owner_id?: string | null
          name: string
          internal_name?: string | null
          type?: Database["public"]["Enums"]["property_type"]
          status?: Database["public"]["Enums"]["property_status"]
          description?: string | null
          address_line1?: string | null
          address_line2?: string | null
          postal_code?: string | null
          city?: string | null
          region?: string | null
          country?: string
          latitude?: number | null
          longitude?: number | null
          municipality_code?: string | null
          timezone?: string
          max_guests?: number
          bedrooms?: number
          beds?: number
          bathrooms?: number
          size_m2?: number | null
          check_in_time?: string
          check_out_time?: string
          min_nights?: number
          currency?: string
          base_price?: number | null
          weekend_price?: number | null
          cleaning_fee?: number
          security_deposit?: number
          extra_guest_fee?: number
          extra_guest_after?: number | null
          amenities?: string[]
          house_rules?: string | null
          pets_allowed?: boolean
          smoking_allowed?: boolean
          events_allowed?: boolean
          wifi_name?: string | null
          wifi_password?: string | null
          access_instructions?: string | null
          parking_info?: string | null
          guidebook?: Json
          cover_image_url?: string | null
          tags?: string[]
          created_at?: string
          updated_at?: string
          registration_number?: string | null
          municipality?: string | null
        }
        Update: {
          id?: string
          organization_id?: string
          owner_id?: string | null
          name?: string
          internal_name?: string | null
          type?: Database["public"]["Enums"]["property_type"]
          status?: Database["public"]["Enums"]["property_status"]
          description?: string | null
          address_line1?: string | null
          address_line2?: string | null
          postal_code?: string | null
          city?: string | null
          region?: string | null
          country?: string
          latitude?: number | null
          longitude?: number | null
          municipality_code?: string | null
          timezone?: string
          max_guests?: number
          bedrooms?: number
          beds?: number
          bathrooms?: number
          size_m2?: number | null
          check_in_time?: string
          check_out_time?: string
          min_nights?: number
          currency?: string
          base_price?: number | null
          weekend_price?: number | null
          cleaning_fee?: number
          security_deposit?: number
          extra_guest_fee?: number
          extra_guest_after?: number | null
          amenities?: string[]
          house_rules?: string | null
          pets_allowed?: boolean
          smoking_allowed?: boolean
          events_allowed?: boolean
          wifi_name?: string | null
          wifi_password?: string | null
          access_instructions?: string | null
          parking_info?: string | null
          guidebook?: Json
          cover_image_url?: string | null
          tags?: string[]
          created_at?: string
          updated_at?: string
          registration_number?: string | null
          municipality?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "properties_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "properties_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "owners"
            referencedColumns: ["id"]
          },
        ]
      }
      property_cleaning: {
        Row: {
          property_id: string
          organization_id: string
          cleaner_id: string | null
          rate_per_clean: number | null
          cleaner_note: string
          door_code: string
          updated_at: string
        }
        Insert: {
          property_id: string
          organization_id: string
          cleaner_id?: string | null
          rate_per_clean?: number | null
          cleaner_note?: string
          door_code?: string
          updated_at?: string
        }
        Update: {
          property_id?: string
          organization_id?: string
          cleaner_id?: string | null
          rate_per_clean?: number | null
          cleaner_note?: string
          door_code?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "property_cleaning_cleaner_id_fkey"
            columns: ["cleaner_id"]
            isOneToOne: false
            referencedRelation: "cleaners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "property_cleaning_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "property_cleaning_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: true
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
        ]
      }
      property_photos: {
        Row: {
          id: string
          organization_id: string
          property_id: string
          url: string
          storage_path: string | null
          caption: string | null
          position: number
          created_at: string
        }
        Insert: {
          id?: string
          organization_id: string
          property_id: string
          url: string
          storage_path?: string | null
          caption?: string | null
          position?: number
          created_at?: string
        }
        Update: {
          id?: string
          organization_id?: string
          property_id?: string
          url?: string
          storage_path?: string | null
          caption?: string | null
          position?: number
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "property_photos_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "property_photos_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
        ]
      }
      quick_replies: {
        Row: {
          id: string
          organization_id: string
          title: string
          body: string
          language: string | null
          position: number
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          organization_id: string
          title: string
          body: string
          language?: string | null
          position?: number
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          organization_id?: string
          title?: string
          body?: string
          language?: string | null
          position?: number
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "quick_replies_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      quote_requests: {
        Row: {
          id: string
          organization_id: string
          units: number
          contact_name: string
          email: string
          phone: string | null
          message: string | null
          status: string
          created_by: string | null
          created_at: string
        }
        Insert: {
          id?: string
          organization_id: string
          units: number
          contact_name: string
          email: string
          phone?: string | null
          message?: string | null
          status?: string
          created_by?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          organization_id?: string
          units?: number
          contact_name?: string
          email?: string
          phone?: string | null
          message?: string | null
          status?: string
          created_by?: string | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "quote_requests_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      rate_plans: {
        Row: {
          id: string
          organization_id: string
          unit_id: string
          name: string
          currency: string
          base_price: number
          min_stay: number
          max_stay: number | null
          cancellation_policy: string
          is_default: boolean
          is_active: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          organization_id: string
          unit_id: string
          name?: string
          currency?: string
          base_price?: number
          min_stay?: number
          max_stay?: number | null
          cancellation_policy?: string
          is_default?: boolean
          is_active?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          organization_id?: string
          unit_id?: string
          name?: string
          currency?: string
          base_price?: number
          min_stay?: number
          max_stay?: number | null
          cancellation_policy?: string
          is_default?: boolean
          is_active?: boolean
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "rate_plans_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rate_plans_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "units"
            referencedColumns: ["id"]
          },
        ]
      }
      refunds: {
        Row: {
          id: string
          organization_id: string
          payment_id: string
          amount_minor: number
          reason: string
          status: string
          provider_refund_id: string | null
          credit_note_id: string | null
          created_by: string | null
          created_at: string
        }
        Insert: {
          id?: string
          organization_id: string
          payment_id: string
          amount_minor: number
          reason: string
          status?: string
          provider_refund_id?: string | null
          credit_note_id?: string | null
          created_by?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          organization_id?: string
          payment_id?: string
          amount_minor?: number
          reason?: string
          status?: string
          provider_refund_id?: string | null
          credit_note_id?: string | null
          created_by?: string | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "refunds_credit_note_id_fkey"
            columns: ["credit_note_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "refunds_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "refunds_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "payments"
            referencedColumns: ["id"]
          },
        ]
      }
      reviews: {
        Row: {
          id: string
          organization_id: string
          property_id: string | null
          booking_id: string | null
          guest_id: string | null
          channel: Database["public"]["Enums"]["channel_id"]
          external_ref: string | null
          rating: number | null
          rating_scale: number
          title: string | null
          body: string | null
          category_ratings: Json
          reviewer_name: string | null
          response: string | null
          response_ai_draft: string | null
          responded_at: string | null
          submitted_at: string
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          organization_id: string
          property_id?: string | null
          booking_id?: string | null
          guest_id?: string | null
          channel?: Database["public"]["Enums"]["channel_id"]
          external_ref?: string | null
          rating?: number | null
          rating_scale?: number
          title?: string | null
          body?: string | null
          category_ratings?: Json
          reviewer_name?: string | null
          response?: string | null
          response_ai_draft?: string | null
          responded_at?: string | null
          submitted_at?: string
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          organization_id?: string
          property_id?: string | null
          booking_id?: string | null
          guest_id?: string | null
          channel?: Database["public"]["Enums"]["channel_id"]
          external_ref?: string | null
          rating?: number | null
          rating_scale?: number
          title?: string | null
          body?: string | null
          category_ratings?: Json
          reviewer_name?: string | null
          response?: string | null
          response_ai_draft?: string | null
          responded_at?: string | null
          submitted_at?: string
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "reviews_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_guest_id_fkey"
            columns: ["guest_id"]
            isOneToOne: false
            referencedRelation: "guests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
        ]
      }
      site_domains: {
        Row: {
          organization_id: string
          domain: string
          domain_key: string | null
          token: string
          status: string
          points_here: boolean
          created_at: string
          verified_at: string | null
          last_checked_at: string | null
        }
        Insert: {
          organization_id: string
          domain: string
          domain_key?: never
          token: string
          status?: string
          points_here?: boolean
          created_at?: string
          verified_at?: string | null
          last_checked_at?: string | null
        }
        Update: {
          organization_id?: string
          domain?: string
          domain_key?: never
          token?: string
          status?: string
          points_here?: boolean
          created_at?: string
          verified_at?: string | null
          last_checked_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "site_domains_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: true
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      smart_locks: {
        Row: {
          id: string
          organization_id: string
          property_id: string | null
          provider: Database["public"]["Enums"]["lock_provider"]
          brand: string
          name: string
          external_id: string
          online: boolean
          battery: number | null
          offline_codes: boolean
          code_rules: Json
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          organization_id: string
          property_id?: string | null
          provider: Database["public"]["Enums"]["lock_provider"]
          brand?: string
          name: string
          external_id: string
          online?: boolean
          battery?: number | null
          offline_codes?: boolean
          code_rules?: Json
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          organization_id?: string
          property_id?: string | null
          provider?: Database["public"]["Enums"]["lock_provider"]
          brand?: string
          name?: string
          external_id?: string
          online?: boolean
          battery?: number | null
          offline_codes?: boolean
          code_rules?: Json
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "smart_locks_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "smart_locks_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
        ]
      }
      subscriptions: {
        Row: {
          organization_id: string
          stripe_customer_id: string | null
          stripe_subscription_id: string | null
          plan: Database["public"]["Enums"]["subscription_plan"]
          billing_interval: string
          status: Database["public"]["Enums"]["subscription_status"]
          units: number
          current_period_end: string | null
          cancel_at_period_end: boolean
          trial_ends_at: string | null
          offer_id: string | null
          direct_booking_fee_bps: number | null
          created_at: string
          updated_at: string
        }
        Insert: {
          organization_id: string
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          plan?: Database["public"]["Enums"]["subscription_plan"]
          billing_interval?: string
          status?: Database["public"]["Enums"]["subscription_status"]
          units?: number
          current_period_end?: string | null
          cancel_at_period_end?: boolean
          trial_ends_at?: string | null
          offer_id?: string | null
          direct_booking_fee_bps?: number | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          organization_id?: string
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          plan?: Database["public"]["Enums"]["subscription_plan"]
          billing_interval?: string
          status?: Database["public"]["Enums"]["subscription_status"]
          units?: number
          current_period_end?: string | null
          cancel_at_period_end?: boolean
          trial_ends_at?: string | null
          offer_id?: string | null
          direct_booking_fee_bps?: number | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscriptions_offer_id_fkey"
            columns: ["offer_id"]
            isOneToOne: false
            referencedRelation: "billing_offers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscriptions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: true
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      task_issues: {
        Row: {
          id: string
          organization_id: string
          task_id: string | null
          property_id: string | null
          booking_id: string | null
          text: string
          severity: string
          status: string
          reported_by: string
          followup_task_id: string | null
          created_at: string
          resolved_at: string | null
        }
        Insert: {
          id?: string
          organization_id: string
          task_id?: string | null
          property_id?: string | null
          booking_id?: string | null
          text: string
          severity?: string
          status?: string
          reported_by?: string
          followup_task_id?: string | null
          created_at?: string
          resolved_at?: string | null
        }
        Update: {
          id?: string
          organization_id?: string
          task_id?: string | null
          property_id?: string | null
          booking_id?: string | null
          text?: string
          severity?: string
          status?: string
          reported_by?: string
          followup_task_id?: string | null
          created_at?: string
          resolved_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "task_issues_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_issues_followup_task_id_fkey"
            columns: ["followup_task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_issues_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_issues_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_issues_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      task_photos: {
        Row: {
          id: string
          organization_id: string
          task_id: string
          issue_id: string | null
          path: string
          by_name: string
          created_at: string
        }
        Insert: {
          id?: string
          organization_id: string
          task_id: string
          issue_id?: string | null
          path: string
          by_name?: string
          created_at?: string
        }
        Update: {
          id?: string
          organization_id?: string
          task_id?: string
          issue_id?: string | null
          path?: string
          by_name?: string
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_photos_issue_id_fkey"
            columns: ["issue_id"]
            isOneToOne: false
            referencedRelation: "task_issues"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_photos_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_photos_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      task_reports: {
        Row: {
          task_id: string
          organization_id: string
          started_at: string | null
          finished_at: string | null
          issues: Json
          updated_at: string
          cleaner_id: string | null
          cleaner_name: string | null
        }
        Insert: {
          task_id: string
          organization_id: string
          started_at?: string | null
          finished_at?: string | null
          issues?: Json
          updated_at?: string
          cleaner_id?: string | null
          cleaner_name?: string | null
        }
        Update: {
          task_id?: string
          organization_id?: string
          started_at?: string | null
          finished_at?: string | null
          issues?: Json
          updated_at?: string
          cleaner_id?: string | null
          cleaner_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "task_reports_cleaner_id_fkey"
            columns: ["cleaner_id"]
            isOneToOne: false
            referencedRelation: "cleaners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_reports_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_reports_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: true
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      tasks: {
        Row: {
          id: string
          organization_id: string
          property_id: string | null
          unit_id: string | null
          booking_id: string | null
          type: Database["public"]["Enums"]["task_type"]
          title: string
          description: string | null
          status: Database["public"]["Enums"]["task_status"]
          priority: Database["public"]["Enums"]["task_priority"]
          due_at: string | null
          starts_at: string | null
          assigned_to: string | null
          assignee_name: string | null
          checklist: Json
          photos: Json
          cost: number | null
          currency: string
          auto_created: boolean
          completed_at: string | null
          completed_by: string | null
          created_by: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          organization_id: string
          property_id?: string | null
          unit_id?: string | null
          booking_id?: string | null
          type?: Database["public"]["Enums"]["task_type"]
          title: string
          description?: string | null
          status?: Database["public"]["Enums"]["task_status"]
          priority?: Database["public"]["Enums"]["task_priority"]
          due_at?: string | null
          starts_at?: string | null
          assigned_to?: string | null
          assignee_name?: string | null
          checklist?: Json
          photos?: Json
          cost?: number | null
          currency?: string
          auto_created?: boolean
          completed_at?: string | null
          completed_by?: string | null
          created_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          organization_id?: string
          property_id?: string | null
          unit_id?: string | null
          booking_id?: string | null
          type?: Database["public"]["Enums"]["task_type"]
          title?: string
          description?: string | null
          status?: Database["public"]["Enums"]["task_status"]
          priority?: Database["public"]["Enums"]["task_priority"]
          due_at?: string | null
          starts_at?: string | null
          assigned_to?: string | null
          assignee_name?: string | null
          checklist?: Json
          photos?: Json
          cost?: number | null
          currency?: string
          auto_created?: boolean
          completed_at?: string | null
          completed_by?: string | null
          created_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tasks_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "units"
            referencedColumns: ["id"]
          },
        ]
      }
      unit_calendar: {
        Row: {
          unit_id: string
          date: string
          organization_id: string
          rate_plan_id: string | null
          price: number | null
          min_stay: number | null
          max_stay: number | null
          closed: boolean
          closed_to_arrival: boolean
          closed_to_departure: boolean
          availability: number | null
          note: string | null
          updated_at: string
        }
        Insert: {
          unit_id: string
          date: string
          organization_id: string
          rate_plan_id?: string | null
          price?: number | null
          min_stay?: number | null
          max_stay?: number | null
          closed?: boolean
          closed_to_arrival?: boolean
          closed_to_departure?: boolean
          availability?: number | null
          note?: string | null
          updated_at?: string
        }
        Update: {
          unit_id?: string
          date?: string
          organization_id?: string
          rate_plan_id?: string | null
          price?: number | null
          min_stay?: number | null
          max_stay?: number | null
          closed?: boolean
          closed_to_arrival?: boolean
          closed_to_departure?: boolean
          availability?: number | null
          note?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "unit_calendar_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unit_calendar_rate_plan_id_fkey"
            columns: ["rate_plan_id"]
            isOneToOne: false
            referencedRelation: "rate_plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unit_calendar_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "units"
            referencedColumns: ["id"]
          },
        ]
      }
      units: {
        Row: {
          id: string
          organization_id: string
          property_id: string
          name: string
          code: string | null
          max_guests: number | null
          bedrooms: number | null
          beds: number | null
          count: number
          is_active: boolean
          position: number
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          organization_id: string
          property_id: string
          name: string
          code?: string | null
          max_guests?: number | null
          bedrooms?: number | null
          beds?: number | null
          count?: number
          is_active?: boolean
          position?: number
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          organization_id?: string
          property_id?: string
          name?: string
          code?: string | null
          max_guests?: number | null
          bedrooms?: number | null
          beds?: number | null
          count?: number
          is_active?: boolean
          position?: number
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "units_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "units_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
        ]
      }
      webhook_endpoints: {
        Row: {
          id: string
          organization_id: string
          url: string
          description: string | null
          secret: string
          events: string[]
          enabled: boolean
          failure_count: number
          last_delivery_at: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          organization_id: string
          url: string
          description?: string | null
          secret?: string
          events?: string[]
          enabled?: boolean
          failure_count?: number
          last_delivery_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          organization_id?: string
          url?: string
          description?: string | null
          secret?: string
          events?: string[]
          enabled?: boolean
          failure_count?: number
          last_delivery_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "webhook_endpoints_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      wood_log: {
        Row: {
          id: string
          organization_id: string
          property_id: string
          delta: number
          stock_after: number
          note: string
          by_name: string
          at: string
        }
        Insert: {
          id?: string
          organization_id: string
          property_id: string
          delta: number
          stock_after: number
          note?: string
          by_name: string
          at?: string
        }
        Update: {
          id?: string
          organization_id?: string
          property_id?: string
          delta?: number
          stock_after?: number
          note?: string
          by_name?: string
          at?: string
        }
        Relationships: [
          {
            foreignKeyName: "wood_log_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wood_log_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      booking_overview: {
        Row: {
          id: string | null
          organization_id: string | null
          property_id: string | null
          unit_id: string | null
          guest_id: string | null
          rate_plan_id: string | null
          confirmation_code: string | null
          kind: Database["public"]["Enums"]["booking_kind"] | null
          status: Database["public"]["Enums"]["booking_status"] | null
          channel: Database["public"]["Enums"]["channel_id"] | null
          source: Database["public"]["Enums"]["booking_source"] | null
          external_ref: string | null
          check_in: string | null
          check_out: string | null
          nights: number | null
          stay: string | null
          arrival_time: string | null
          departure_time: string | null
          adults: number | null
          children: number | null
          infants: number | null
          pets: number | null
          currency: string | null
          accommodation_amount: number | null
          cleaning_fee: number | null
          extra_fees: number | null
          discount_amount: number | null
          tax_amount: number | null
          total_amount: number | null
          channel_commission: number | null
          payout_amount: number | null
          paid_amount: number | null
          security_deposit: number | null
          guest_note: string | null
          internal_note: string | null
          raw: Json | null
          booked_at: string | null
          confirmed_at: string | null
          cancelled_at: string | null
          cancellation_reason: string | null
          created_by: string | null
          created_at: string | null
          updated_at: string | null
          property_name: string | null
          property_image: string | null
          unit_name: string | null
          guest_name: string | null
          guest_email: string | null
          guest_phone: string | null
        }
        Relationships: [
        ]
      }
      property_monthly_stats: {
        Row: {
          organization_id: string | null
          property_id: string | null
          month: string | null
          days_in_month: number | null
          booked_nights: number | null
          occupancy_pct: number | null
          revenue: number | null
          adr: number | null
        }
        Relationships: [
        ]
      }
    }
    Functions: {
      accept_invitation: { Args: { invite_token: string }; Returns: string }
      can_access_task_photo: { Args: { object_name: string }; Returns: boolean }
      can_manage: { Args: { org: string }; Returns: boolean }
      create_organization: { Args: { org_name: string; org_slug?: string }; Returns: Database["public"]["Tables"]["organizations"]["Row"] }
      gdpr_anonymize_guest: { Args: { p_guest: string }; Returns: Json }
      generate_confirmation_code: { Args: Record<PropertyKey, never>; Returns: string }
      get_published_guidebook: { Args: { token: string }; Returns: Json }
      has_org_role: { Args: { org: string; roles: Database["public"]["Enums"]["org_role"][] }; Returns: boolean }
      is_my_task: { Args: { task: string }; Returns: boolean }
      is_org_admin: { Args: { org: string }; Returns: boolean }
      is_org_member: { Args: { org: string }; Returns: boolean }
      is_reserved_slug: { Args: { candidate: string }; Returns: boolean }
      is_staff: { Args: { org: string }; Returns: boolean }
      my_owner_ids: { Args: Record<PropertyKey, never>; Returns: string[] }
      my_owner_property_ids: { Args: Record<PropertyKey, never>; Returns: string[] }
      my_task_property_ids: { Args: Record<PropertyKey, never>; Returns: string[] }
      my_task_stays: { Args: Record<PropertyKey, never>; Returns: string[] }
      next_invoice_number: { Args: { org: string; kind: Database["public"]["Enums"]["invoice_kind"] }; Returns: string }
      owner_portal_org: { Args: { p_owner: string }; Returns: string[] }
      owner_portal_org_v2: { Args: { p_owner: string }; Returns: string[] }
      seed_quick_replies: { Args: { org: string }; Returns: undefined }
      slugify: { Args: { input: string }; Returns: string }
      unit_is_available: { Args: { p_unit: string; p_check_in: string; p_check_out: string; p_ignore_booking?: string }; Returns: boolean }
      user_org_ids: { Args: Record<PropertyKey, never>; Returns: string[] }
    }
    Enums: {
      automation_run_status: "success" | "skipped" | "failed" | "dry_run"
      autopilot_mode: "off" | "draft" | "auto"
      booking_kind: "reservation" | "block" | "owner_stay"
      booking_source: "manual" | "ical" | "channex" | "api" | "website"
      booking_status: "inquiry" | "pending" | "confirmed" | "checked_in" | "checked_out" | "cancelled" | "no_show"
      channel_id: "airbnb" | "booking" | "vrbo" | "expedia" | "google" | "direct" | "other"
      conversation_status: "open" | "pending" | "closed"
      expense_category: "cleaning" | "maintenance" | "supplies" | "utilities" | "commission" | "tax" | "insurance" | "software" | "other"
      id_method: "no_bankid" | "se_bankid" | "dk_mitid" | "fi_ftn"
      id_status: "requested" | "started" | "verified" | "mismatch" | "failed" | "manual"
      invoice_kind: "invoice" | "receipt" | "credit_note"
      lock_code_kind: "guest" | "cleaner" | "manual"
      lock_code_status: "pending" | "setting" | "active" | "removing" | "removed" | "expired" | "failed"
      lock_provider: "seam" | "nuki" | "demo"
      message_direction: "inbound" | "outbound"
      message_medium: "channel" | "email" | "sms" | "whatsapp" | "internal"
      message_sender: "guest" | "user" | "ai" | "system"
      message_status: "draft" | "scheduled" | "queued" | "sent" | "delivered" | "read" | "failed"
      org_role: "owner" | "admin" | "manager" | "staff" | "cleaner"
      owner_statement_status: "draft" | "approved" | "sent" | "paid"
      payment_provider: "stripe" | "vipps" | "swish" | "demo" | "manual"
      payment_status: "requires_payment" | "pending" | "authorized" | "paid" | "partially_refunded" | "refunded" | "cancelled" | "failed" | "expired"
      price_suggestion_status: "pending" | "applied" | "rejected" | "expired"
      pricing_mode: "off" | "suggest" | "auto"
      property_status: "draft" | "active" | "inactive" | "archived"
      property_type: "cabin" | "apartment" | "house" | "room" | "villa" | "studio" | "other"
      subscription_plan: "trial" | "starter" | "pro" | "business"
      subscription_status: "trialing" | "active" | "past_due" | "canceled" | "incomplete" | "incomplete_expired" | "unpaid" | "paused"
      task_priority: "low" | "normal" | "high" | "urgent"
      task_status: "todo" | "in_progress" | "done" | "cancelled"
      task_type: "cleaning" | "maintenance" | "inspection" | "check_in" | "check_out" | "laundry" | "restock" | "other"
      template_trigger: "manual" | "booking_confirmed" | "before_check_in" | "check_in" | "during_stay" | "before_check_out" | "check_out" | "after_check_out" | "booking_cancelled" | "inquiry"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type PublicSchema = Database["public"]
export type Tables<T extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][T]["Row"]
export type TablesInsert<T extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][T]["Insert"]
export type TablesUpdate<T extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][T]["Update"]
export type Views<T extends keyof PublicSchema["Views"]> = PublicSchema["Views"][T]["Row"]
export type Enums<T extends keyof PublicSchema["Enums"]> = PublicSchema["Enums"][T]
