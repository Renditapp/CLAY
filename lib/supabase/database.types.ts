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
      businesses: {
        Row: {
          id: string
          owner_id: string
          name: string
          slug: string
          type: string | null
          phone: string | null
          email: string | null
          address: string | null
          timezone: string
          currency: string
          logo_url: string | null
          plan: string
          plan_expires_at: string | null
          telegram_bot_token: string | null
          telegram_chat_id: string | null
          viber_bot_token: string | null
          viber_chat_id: string | null
          owner_whatsapp: string | null
          onboarding_completed: boolean
          ls_subscription_id: string | null
          ls_variant_id: string | null
          email_provider: string | null
          smtp_host: string | null
          smtp_port: number | null
          smtp_user: string | null
          smtp_pass: string | null
          smtp_from: string | null
          resend_api_key: string | null
          meta_whatsapp_phone_number_id: string | null
          meta_whatsapp_access_token: string | null
          wa_template_confirmation: string | null
          wa_template_reminder: string | null
          wa_template_thankyou: string | null
          wa_template_reactivation: string | null
          wa_template_birthday: string | null
          wa_template_language: string | null
          brand_color: string | null
          notification_language: string | null
          enabled_modules: string[] | null
          created_at: string
          updated_at: string
          owner_pin_hash: string | null
          delivery_days: number
          delivery_days_max: number
          kiln_capacity: number
          late_tolerance_min: number
          plant_milk_extra: number
        }
        Insert: {
          id?: string
          owner_id: string
          name: string
          slug: string
          type?: string | null
          phone?: string | null
          email?: string | null
          address?: string | null
          timezone?: string
          currency?: string
          logo_url?: string | null
          plan?: string
          plan_expires_at?: string | null
          telegram_bot_token?: string | null
          telegram_chat_id?: string | null
          viber_bot_token?: string | null
          viber_chat_id?: string | null
          owner_whatsapp?: string | null
          onboarding_completed?: boolean
          ls_subscription_id?: string | null
          ls_variant_id?: string | null
          email_provider?: string | null
          smtp_host?: string | null
          smtp_port?: number | null
          smtp_user?: string | null
          smtp_pass?: string | null
          smtp_from?: string | null
          resend_api_key?: string | null
          meta_whatsapp_phone_number_id?: string | null
          meta_whatsapp_access_token?: string | null
          wa_template_confirmation?: string | null
          wa_template_reminder?: string | null
          wa_template_thankyou?: string | null
          wa_template_reactivation?: string | null
          wa_template_birthday?: string | null
          wa_template_language?: string | null
          brand_color?: string | null
          notification_language?: string | null
          enabled_modules?: string[] | null
          created_at?: string
          updated_at?: string
          owner_pin_hash?: string | null
          delivery_days?: number
          delivery_days_max?: number
          kiln_capacity?: number
          late_tolerance_min?: number
          plant_milk_extra?: number
        }
        Update: {
          id?: string
          owner_id?: string
          name?: string
          slug?: string
          type?: string | null
          phone?: string | null
          email?: string | null
          address?: string | null
          timezone?: string
          currency?: string
          logo_url?: string | null
          plan?: string
          plan_expires_at?: string | null
          telegram_bot_token?: string | null
          telegram_chat_id?: string | null
          viber_bot_token?: string | null
          viber_chat_id?: string | null
          owner_whatsapp?: string | null
          onboarding_completed?: boolean
          ls_subscription_id?: string | null
          ls_variant_id?: string | null
          email_provider?: string | null
          smtp_host?: string | null
          smtp_port?: number | null
          smtp_user?: string | null
          smtp_pass?: string | null
          smtp_from?: string | null
          resend_api_key?: string | null
          meta_whatsapp_phone_number_id?: string | null
          meta_whatsapp_access_token?: string | null
          wa_template_confirmation?: string | null
          wa_template_reminder?: string | null
          wa_template_thankyou?: string | null
          wa_template_reactivation?: string | null
          wa_template_birthday?: string | null
          wa_template_language?: string | null
          brand_color?: string | null
          notification_language?: string | null
          enabled_modules?: string[] | null
          created_at?: string
          updated_at?: string
          owner_pin_hash?: string | null
          delivery_days?: number
          delivery_days_max?: number
          kiln_capacity?: number
          late_tolerance_min?: number
          plant_milk_extra?: number
        }
        Relationships: {
          foreignKeyName: string
          columns: string[]
          isOneToOne?: boolean
          referencedRelation: string
          referencedColumns: string[]
        }[]
      }
      employees: {
        Row: {
          id: string
          business_id: string
          user_id: string | null
          name: string
          role: string
          phone: string | null
          email: string | null
          avatar_url: string | null
          is_active: boolean
          created_at: string
          schedule: Json
        }
        Insert: {
          id?: string
          business_id: string
          user_id?: string | null
          name: string
          role?: string
          phone?: string | null
          email?: string | null
          avatar_url?: string | null
          is_active?: boolean
          created_at?: string
          schedule?: Json
        }
        Update: {
          id?: string
          business_id?: string
          user_id?: string | null
          name?: string
          role?: string
          phone?: string | null
          email?: string | null
          avatar_url?: string | null
          is_active?: boolean
          created_at?: string
          schedule?: Json
        }
        Relationships: [
          {
            foreignKeyName: "employees_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          }
        ]
      }
      services: {
        Row: {
          id: string
          business_id: string
          name: string
          description: string | null
          price: number
          duration_min: number
          category: string | null
          is_active: boolean
          capacity: number
          created_at: string
          kind: string
          piece_code: string | null
          size_label: string | null
          cost_price: number | null
          min_qty: number | null
          image_url: string | null
          asks_milk: boolean
        }
        Insert: {
          id?: string
          business_id: string
          name: string
          description?: string | null
          price: number
          duration_min?: number
          category?: string | null
          is_active?: boolean
          capacity?: number
          created_at?: string
          kind?: string
          piece_code?: string | null
          size_label?: string | null
          cost_price?: number | null
          min_qty?: number | null
          image_url?: string | null
          asks_milk?: boolean
        }
        Update: {
          id?: string
          business_id?: string
          name?: string
          description?: string | null
          price?: number
          duration_min?: number
          category?: string | null
          is_active?: boolean
          capacity?: number
          created_at?: string
          kind?: string
          piece_code?: string | null
          size_label?: string | null
          cost_price?: number | null
          min_qty?: number | null
          image_url?: string | null
          asks_milk?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "services_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          }
        ]
      }
      clients: {
        Row: {
          id: string
          business_id: string
          name: string
          phone: string | null
          email: string | null
          notes: string | null
          tags: string[]
          telegram_id: string | null
          viber_user_id: string | null
          whatsapp_number: string | null
          birthday: string | null
          total_visits: number
          total_spent: number
          last_visit_at: string | null
          created_at: string
        }
        Insert: {
          id?: string
          business_id: string
          name: string
          phone?: string | null
          email?: string | null
          notes?: string | null
          tags?: string[]
          telegram_id?: string | null
          viber_user_id?: string | null
          whatsapp_number?: string | null
          birthday?: string | null
          total_visits?: number
          total_spent?: number
          last_visit_at?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          business_id?: string
          name?: string
          phone?: string | null
          email?: string | null
          notes?: string | null
          tags?: string[]
          telegram_id?: string | null
          viber_user_id?: string | null
          whatsapp_number?: string | null
          birthday?: string | null
          total_visits?: number
          total_spent?: number
          last_visit_at?: string | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "clients_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          }
        ]
      }
      appointments: {
        Row: {
          id: string
          business_id: string
          client_id: string | null
          employee_id: string | null
          service_id: string | null
          starts_at: string
          ends_at: string
          status: string
          price: number | null
          notes: string | null
          source: string
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          business_id: string
          client_id?: string | null
          employee_id?: string | null
          service_id?: string | null
          starts_at: string
          ends_at: string
          status?: string
          price?: number | null
          notes?: string | null
          source?: string
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          business_id?: string
          client_id?: string | null
          employee_id?: string | null
          service_id?: string | null
          starts_at?: string
          ends_at?: string
          status?: string
          price?: number | null
          notes?: string | null
          source?: string
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "appointments_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointments_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointments_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointments_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          }
        ]
      }
      transactions: {
        Row: {
          id: string
          business_id: string
          appointment_id: string | null
          client_id: string | null
          employee_id: string | null
          amount: number
          payment_method: string
          status: string
          items: Json
          receipt_number: string | null
          created_at: string
          payments: Json
          tip: number
          discount: number
          table_label: string | null
          shift_id: string | null
          barra_amount: number
          ceramica_amount: number
          is_deposit: boolean
        }
        Insert: {
          id?: string
          business_id: string
          appointment_id?: string | null
          client_id?: string | null
          employee_id?: string | null
          amount: number
          payment_method?: string
          status?: string
          items?: Json
          receipt_number?: string | null
          created_at?: string
          payments?: Json
          tip?: number
          discount?: number
          table_label?: string | null
          shift_id?: string | null
          barra_amount?: number
          ceramica_amount?: number
          is_deposit?: boolean
        }
        Update: {
          id?: string
          business_id?: string
          appointment_id?: string | null
          client_id?: string | null
          employee_id?: string | null
          amount?: number
          payment_method?: string
          status?: string
          items?: Json
          receipt_number?: string | null
          created_at?: string
          payments?: Json
          tip?: number
          discount?: number
          table_label?: string | null
          shift_id?: string | null
          barra_amount?: number
          ceramica_amount?: number
          is_deposit?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "transactions_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          }
        ]
      }
      inventory_items: {
        Row: {
          id: string
          business_id: string
          name: string
          sku: string | null
          barcode: string | null
          description: string | null
          photo_url: string | null
          category: string | null
          unit: string
          quantity: number
          low_stock_threshold: number
          cost_price: number | null
          sell_price: number | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          business_id: string
          name: string
          sku?: string | null
          barcode?: string | null
          description?: string | null
          photo_url?: string | null
          category?: string | null
          unit?: string
          quantity?: number
          low_stock_threshold?: number
          cost_price?: number | null
          sell_price?: number | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          business_id?: string
          name?: string
          sku?: string | null
          barcode?: string | null
          description?: string | null
          photo_url?: string | null
          category?: string | null
          unit?: string
          quantity?: number
          low_stock_threshold?: number
          cost_price?: number | null
          sell_price?: number | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventory_items_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          }
        ]
      }
      inventory_movements: {
        Row: {
          id: string
          business_id: string
          item_id: string
          type: string
          quantity: number
          note: string | null
          created_by: string | null
          created_at: string
        }
        Insert: {
          id?: string
          business_id: string
          item_id: string
          type: string
          quantity: number
          note?: string | null
          created_by?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          business_id?: string
          item_id?: string
          type?: string
          quantity?: number
          note?: string | null
          created_by?: string | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventory_movements_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_movements_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "inventory_items"
            referencedColumns: ["id"]
          }
        ]
      }
      notification_log: {
        Row: {
          id: string
          business_id: string
          ref_id: string
          type: string
          channel: string
          sent_at: string
        }
        Insert: {
          id?: string
          business_id: string
          ref_id: string
          type: string
          channel?: string
          sent_at?: string
        }
        Update: {
          id?: string
          business_id?: string
          ref_id?: string
          type?: string
          channel?: string
          sent_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_log_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          }
        ]
      }
      business_hours: {
        Row: {
          id: string
          business_id: string
          day_of_week: number
          is_open: boolean
          open_time: string
          close_time: string
          break_start: string | null
          break_end: string | null
        }
        Insert: {
          id?: string
          business_id: string
          day_of_week: number
          is_open?: boolean
          open_time?: string
          close_time?: string
          break_start?: string | null
          break_end?: string | null
        }
        Update: {
          id?: string
          business_id?: string
          day_of_week?: number
          is_open?: boolean
          open_time?: string
          close_time?: string
          break_start?: string | null
          break_end?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "business_hours_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          }
        ]
      }
      open_tabs: {
        Row: {
          id: string
          business_id: string
          label: string
          client_id: string | null
          items: Json
          people: number | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          business_id: string
          label: string
          client_id?: string | null
          items?: Json
          people?: number | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          business_id?: string
          label?: string
          client_id?: string | null
          items?: Json
          people?: number | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      cash_shifts: {
        Row: {
          id: string
          business_id: string
          opened_by: string
          opened_at: string
          opening_float: number
          closed_at: string | null
          closed_by: string | null
          expected_cash: number | null
          counted_cash: number | null
          difference: number | null
          count_detail: Json | null
          notes: string | null
          status: string
        }
        Insert: {
          id?: string
          business_id: string
          opened_by: string
          opened_at?: string
          opening_float?: number
          closed_at?: string | null
          closed_by?: string | null
          expected_cash?: number | null
          counted_cash?: number | null
          difference?: number | null
          count_detail?: Json | null
          notes?: string | null
          status?: string
        }
        Update: {
          id?: string
          business_id?: string
          opened_by?: string
          opened_at?: string
          opening_float?: number
          closed_at?: string | null
          closed_by?: string | null
          expected_cash?: number | null
          counted_cash?: number | null
          difference?: number | null
          count_detail?: Json | null
          notes?: string | null
          status?: string
        }
        Relationships: []
      }
      cash_movements: {
        Row: {
          id: string
          business_id: string
          shift_id: string
          type: string
          amount: number
          reason: string
          created_by: string | null
          created_at: string
        }
        Insert: {
          id?: string
          business_id: string
          shift_id: string
          type: string
          amount: number
          reason: string
          created_by?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          business_id?: string
          shift_id?: string
          type?: string
          amount?: number
          reason?: string
          created_by?: string | null
          created_at?: string
        }
        Relationships: []
      }
      firings: {
        Row: {
          id: string
          business_id: string
          fired_on: string
          place: string
          cost: number
          notes: string | null
          created_at: string
        }
        Insert: {
          id?: string
          business_id: string
          fired_on: string
          place?: string
          cost?: number
          notes?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          business_id?: string
          fired_on?: string
          place?: string
          cost?: number
          notes?: string | null
          created_at?: string
        }
        Relationships: []
      }
      pieces: {
        Row: {
          id: string
          business_id: string
          transaction_id: string | null
          client_id: string | null
          service_id: string | null
          folio: string | null
          piece_name: string
          customer_name: string | null
          customer_phone: string | null
          status: string
          painted_at: string
          due_internal: string | null
          celebration_date: string | null
          firing_id: string | null
          ready_at: string | null
          hold_until: string | null
          notified_at: string | null
          delivered_at: string | null
          balance_due: number
          firing_order: number | null
          notes: string | null
          created_at: string
        }
        Insert: {
          id?: string
          business_id: string
          transaction_id?: string | null
          client_id?: string | null
          service_id?: string | null
          folio?: string | null
          piece_name: string
          customer_name?: string | null
          customer_phone?: string | null
          status?: string
          painted_at?: string
          due_internal?: string | null
          celebration_date?: string | null
          firing_id?: string | null
          ready_at?: string | null
          hold_until?: string | null
          notified_at?: string | null
          delivered_at?: string | null
          balance_due?: number
          firing_order?: number | null
          notes?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          business_id?: string
          transaction_id?: string | null
          client_id?: string | null
          service_id?: string | null
          folio?: string | null
          piece_name?: string
          customer_name?: string | null
          customer_phone?: string | null
          status?: string
          painted_at?: string
          due_internal?: string | null
          celebration_date?: string | null
          firing_id?: string | null
          ready_at?: string | null
          hold_until?: string | null
          notified_at?: string | null
          delivered_at?: string | null
          balance_due?: number
          firing_order?: number | null
          notes?: string | null
          created_at?: string
        }
        Relationships: []
      }
      staff_punches: {
        Row: {
          id: string
          business_id: string
          employee_id: string
          kind: string
          punched_at: string
          photo_path: string | null
          note: string | null
          edited_by: string | null
          created_at: string
        }
        Insert: {
          id?: string
          business_id: string
          employee_id: string
          kind: string
          punched_at?: string
          photo_path?: string | null
          note?: string | null
          edited_by?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          business_id?: string
          employee_id?: string
          kind?: string
          punched_at?: string
          photo_path?: string | null
          note?: string | null
          edited_by?: string | null
          created_at?: string
        }
        Relationships: []
      }
      service_notes: {
        Row: {
          id: string
          business_id: string
          transaction_id: string | null
          piece_id: string | null
          client_id: string | null
          receipt: string | null
          customer_name: string | null
          customer_phone: string | null
          kind: string
          body: string
          status: string
          resolution: string | null
          resolved_at: string | null
          created_by: string | null
          created_at: string
        }
        Insert: {
          id?: string
          business_id: string
          transaction_id?: string | null
          piece_id?: string | null
          client_id?: string | null
          receipt?: string | null
          customer_name?: string | null
          customer_phone?: string | null
          kind?: string
          body: string
          status?: string
          resolution?: string | null
          resolved_at?: string | null
          created_by?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          business_id?: string
          transaction_id?: string | null
          piece_id?: string | null
          client_id?: string | null
          receipt?: string | null
          customer_name?: string | null
          customer_phone?: string | null
          kind?: string
          body?: string
          status?: string
          resolution?: string | null
          resolved_at?: string | null
          created_by?: string | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "service_notes_piece_id_fkey"
            columns: ["piece_id"]
            isOneToOne: false
            referencedRelation: "pieces"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_notes_transaction_id_fkey"
            columns: ["transaction_id"]
            isOneToOne: false
            referencedRelation: "transactions"
            referencedColumns: ["id"]
          }
        ]
      }
      piece_photos: {
        Row: {
          id: string
          business_id: string
          piece_id: string | null
          service_note_id: string | null
          transaction_id: string | null
          client_id: string | null
          folio: string | null
          stage: string
          storage_path: string
          width: number | null
          height: number | null
          size_bytes: number | null
          note: string | null
          taken_by: string | null
          taken_at: string
        }
        Insert: {
          id?: string
          business_id: string
          piece_id?: string | null
          service_note_id?: string | null
          transaction_id?: string | null
          client_id?: string | null
          folio?: string | null
          stage: string
          storage_path: string
          width?: number | null
          height?: number | null
          size_bytes?: number | null
          note?: string | null
          taken_by?: string | null
          taken_at?: string
        }
        Update: {
          id?: string
          business_id?: string
          piece_id?: string | null
          service_note_id?: string | null
          transaction_id?: string | null
          client_id?: string | null
          folio?: string | null
          stage?: string
          storage_path?: string
          width?: number | null
          height?: number | null
          size_bytes?: number | null
          note?: string | null
          taken_by?: string | null
          taken_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "piece_photos_piece_id_fkey"
            columns: ["piece_id"]
            isOneToOne: false
            referencedRelation: "pieces"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "piece_photos_service_note_id_fkey"
            columns: ["service_note_id"]
            isOneToOne: false
            referencedRelation: "service_notes"
            referencedColumns: ["id"]
          }
        ]
      }
    }
    Views: Record<string, never>
    Functions: {
      set_owner_pin: {
        Args: { p_business_id: string; p_pin: string }
        Returns: undefined
      }
      check_owner_pin: {
        Args: { p_business_id: string; p_pin: string }
        Returns: boolean
      }
      piece_queue_position: {
        Args: { p_piece_id: string }
        Returns: number
      }
      staff_punch_lookup: {
        Args: { p_business_id: string; p_pin: string; p_tz?: string }
        Returns: { employee_id: string; name: string; last_kind: string | null; last_at: string | null; next_kinds: string[] }[]
      }
      staff_punch: {
        Args: { p_business_id: string; p_pin: string; p_kind: string; p_tz?: string }
        Returns: { punch_id: string; employee_id: string; name: string; kind: string; punched_at: string }[]
      }
      set_employee_pin: {
        Args: { p_employee_id: string; p_pin: string }
        Returns: undefined
      }
      employees_with_pin: {
        Args: { p_business_id: string }
        Returns: string[]
      }
      has_owner_pin: {
        Args: { p_business_id: string }
        Returns: boolean
      }
      get_booked_slots: {
        Args: Record<string, unknown>
        Returns: {
          starts_at: string
          ends_at: string
        }[]
      }
    }
    Enums: Record<string, never>
    CompositeTypes: Record<string, never>
  }
}
