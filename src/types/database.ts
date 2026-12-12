// AUTOGENERERT av scripts/gen-db-types.py fra supabase/migrations. Ikke rediger for hånd.

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  public: {
    Tables: {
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
      can_manage: { Args: { org: string }; Returns: boolean }
      create_organization: { Args: { org_name: string; org_slug?: string }; Returns: Database["public"]["Tables"]["organizations"]["Row"] }
      generate_confirmation_code: { Args: Record<PropertyKey, never>; Returns: string }
      get_published_guidebook: { Args: { token: string }; Returns: Json }
      has_org_role: { Args: { org: string; roles: Database["public"]["Enums"]["org_role"][] }; Returns: boolean }
      is_org_member: { Args: { org: string }; Returns: boolean }
      next_invoice_number: { Args: { org: string; kind: Database["public"]["Enums"]["invoice_kind"] }; Returns: string }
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
      invoice_kind: "invoice" | "receipt" | "credit_note"
      message_direction: "inbound" | "outbound"
      message_medium: "channel" | "email" | "sms" | "whatsapp" | "internal"
      message_sender: "guest" | "user" | "ai" | "system"
      message_status: "draft" | "scheduled" | "queued" | "sent" | "delivered" | "read" | "failed"
      org_role: "owner" | "admin" | "manager" | "staff" | "cleaner"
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
