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
  private: {
    Tables: {
      supplier_variants: {
        Row: {
          cost_currency: string | null
          cost_minor: number | null
          estimated_delivery_max_days: number | null
          estimated_delivery_min_days: number | null
          id: string
          is_preferred: boolean
          source_url: string | null
          stock_checked_at: string | null
          supplier_id: string
          supplier_sku: string
          supplier_stock_quantity: number | null
          supplier_stock_status: string
          variant_id: string
        }
        ComputedFields: never
        Insert: {
          cost_currency?: string | null
          cost_minor?: number | null
          estimated_delivery_max_days?: number | null
          estimated_delivery_min_days?: number | null
          id?: string
          is_preferred?: boolean
          source_url?: string | null
          stock_checked_at?: string | null
          supplier_id: string
          supplier_sku: string
          supplier_stock_quantity?: number | null
          supplier_stock_status?: string
          variant_id: string
        }
        Update: {
          cost_currency?: string | null
          cost_minor?: number | null
          estimated_delivery_max_days?: number | null
          estimated_delivery_min_days?: number | null
          id?: string
          is_preferred?: boolean
          source_url?: string | null
          stock_checked_at?: string | null
          supplier_id?: string
          supplier_sku?: string
          supplier_stock_quantity?: number | null
          supplier_stock_status?: string
          variant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "supplier_variants_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      suppliers: {
        Row: {
          contact_details: Json | null
          created_at: string
          external_reference: string | null
          fulfillment_origin: string | null
          id: string
          name: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          contact_details?: Json | null
          created_at?: string
          external_reference?: string | null
          fulfillment_origin?: string | null
          id?: string
          name: string
          status?: string
          updated_at?: string
        }
        Update: {
          contact_details?: Json | null
          created_at?: string
          external_reference?: string | null
          fulfillment_origin?: string | null
          id?: string
          name?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      admin_settings: {
        Row: {
          key: string
          updated_at: string
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          value: NonNullable<Json>
        }
        Update: {
          key?: string
          updated_at?: string
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      admin_users: {
        Row: {
          created_at: string
          display_name: string
          email: string
          is_active: boolean
          role: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_name: string
          email: string
          is_active?: boolean
          role?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          display_name?: string
          email?: string
          is_active?: boolean
          role?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      announcements: {
        Row: {
          created_at: string
          destination: string | null
          ends_at: string | null
          id: string
          is_active: boolean
          is_dismissible: boolean
          message: string
          priority: number
          starts_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          destination?: string | null
          ends_at?: string | null
          id?: string
          is_active?: boolean
          is_dismissible?: boolean
          message: string
          priority?: number
          starts_at: string
        }
        Update: {
          created_at?: string
          destination?: string | null
          ends_at?: string | null
          id?: string
          is_active?: boolean
          is_dismissible?: boolean
          message?: string
          priority?: number
          starts_at?: string
        }
        Relationships: []
      }
      catalog_currency_conversion_audit: {
        Row: {
          converted_at: string
          eur_to_pkr_rate: number
          product_id: string
          rate_date: string
          source_compare_at_price_minor: number | null
          source_currency: string
          source_price_minor: number
          target_compare_at_price_minor: number | null
          target_currency: string
          target_price_minor: number
          variant_id: string
        }
        ComputedFields: never
        Insert: {
          converted_at?: string
          eur_to_pkr_rate: number
          product_id: string
          rate_date: string
          source_compare_at_price_minor?: number | null
          source_currency: string
          source_price_minor: number
          target_compare_at_price_minor?: number | null
          target_currency: string
          target_price_minor: number
          variant_id: string
        }
        Update: {
          converted_at?: string
          eur_to_pkr_rate?: number
          product_id?: string
          rate_date?: string
          source_compare_at_price_minor?: number | null
          source_currency?: string
          source_price_minor?: number
          target_compare_at_price_minor?: number | null
          target_currency?: string
          target_price_minor?: number
          variant_id?: string
        }
        Relationships: []
      }
      categories: {
        Row: {
          description: string | null
          id: string
          is_active: boolean
          name: string
          parent_id: string | null
          slug: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          description?: string | null
          id?: string
          is_active?: boolean
          name: string
          parent_id?: string | null
          slug: string
          sort_order?: number
        }
        Update: {
          description?: string | null
          id?: string
          is_active?: boolean
          name?: string
          parent_id?: string | null
          slug?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "categories_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      homepage_editorial_campaigns: {
        Row: {
          body: string
          category_id: string
          created_at: string
          desktop_media_path: string
          heading: string
          id: string
          is_approved: boolean
          is_published: boolean
          media_alt: string
          mobile_media_path: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          body: string
          category_id: string
          created_at?: string
          desktop_media_path: string
          heading: string
          id?: string
          is_approved?: boolean
          is_published?: boolean
          media_alt: string
          mobile_media_path: string
          sort_order?: number
        }
        Update: {
          body?: string
          category_id?: string
          created_at?: string
          desktop_media_path?: string
          heading?: string
          id?: string
          is_approved?: boolean
          is_published?: boolean
          media_alt?: string
          mobile_media_path?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "homepage_editorial_campaigns_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      homepage_editorial_products: {
        Row: {
          campaign_id: string
          desktop_x: number | null
          desktop_y: number | null
          display_order: number
          mobile_x: number | null
          mobile_y: number | null
          product_id: string
        }
        ComputedFields: never
        Insert: {
          campaign_id: string
          desktop_x?: number | null
          desktop_y?: number | null
          display_order: number
          mobile_x?: number | null
          mobile_y?: number | null
          product_id: string
        }
        Update: {
          campaign_id?: string
          desktop_x?: number | null
          desktop_y?: number | null
          display_order?: number
          mobile_x?: number | null
          mobile_y?: number | null
          product_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "homepage_editorial_products_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "homepage_editorial_campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "homepage_editorial_products_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      homepage_faqs: {
        Row: {
          answer: string
          created_at: string
          id: string
          is_published: boolean
          question: string
          show_on_homepage: boolean
          slug: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          answer: string
          created_at?: string
          id?: string
          is_published?: boolean
          question: string
          show_on_homepage?: boolean
          slug: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          answer?: string
          created_at?: string
          id?: string
          is_published?: boolean
          question?: string
          show_on_homepage?: boolean
          slug?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      order_items: {
        Row: {
          base_unit_minor: number
          charged_unit_minor: number
          id: string
          line_total_minor: number
          order_id: string
          product_id: string
          product_name: string
          quantity: number
          variant_id: string
          variant_sku: string | null
          variant_title: string | null
        }
        ComputedFields: never
        Insert: {
          base_unit_minor: number
          charged_unit_minor: number
          id?: string
          line_total_minor: number
          order_id: string
          product_id: string
          product_name: string
          quantity: number
          variant_id: string
          variant_sku?: string | null
          variant_title?: string | null
        }
        Update: {
          base_unit_minor?: number
          charged_unit_minor?: number
          id?: string
          line_total_minor?: number
          order_id?: string
          product_id?: string
          product_name?: string
          quantity?: number
          variant_id?: string
          variant_sku?: string | null
          variant_title?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "product_variants"
            referencedColumns: ["id"]
          },
        ]
      }
      order_tracking_events: {
        Row: {
          attempts: number
          claimed_at: string | null
          created_at: string
          event_id: string
          event_name: string
          event_time: string
          id: string
          last_error: string | null
          next_attempt_at: string
          order_id: string
          sent_at: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          claimed_at?: string | null
          created_at?: string
          event_id: string
          event_name: string
          event_time: string
          id?: string
          last_error?: string | null
          next_attempt_at?: string
          order_id: string
          sent_at?: string | null
          status?: string
        }
        Update: {
          attempts?: number
          claimed_at?: string | null
          created_at?: string
          event_id?: string
          event_name?: string
          event_time?: string
          id?: string
          last_error?: string | null
          next_attempt_at?: string
          order_id?: string
          sent_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_tracking_events_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          ad_campaign_id: string | null
          ad_id: string | null
          address_line1: string
          address_line2: string | null
          adset_id: string | null
          channel: string
          city: string
          confirmed_at: string | null
          country: string
          created_at: string
          currency: string
          customer_email: string
          customer_name: string
          customer_phone: string
          discount_minor: number
          id: string
          idempotency_key: string
          items_summary: string
          landing_path: string | null
          meta_context: Json | null
          meta_purchase_claimed_at: string | null
          meta_purchase_sent_at: string | null
          order_number: number
          postal_code: string | null
          province: string | null
          referrer_host: string | null
          shipping_minor: number
          status: string
          status_updated_at: string
          subtotal_minor: number
          total_minor: number
          utm_campaign: string | null
          utm_content: string | null
          utm_data: Json | null
          utm_medium: string | null
          utm_placement: string | null
          utm_source: string | null
          utm_term: string | null
        }
        ComputedFields: never
        Insert: {
          ad_campaign_id?: string | null
          ad_id?: string | null
          address_line1: string
          address_line2?: string | null
          adset_id?: string | null
          channel: string
          city: string
          confirmed_at?: string | null
          country: string
          created_at?: string
          currency: string
          customer_email: string
          customer_name: string
          customer_phone: string
          discount_minor: number
          id?: string
          idempotency_key: string
          items_summary: string
          landing_path?: string | null
          meta_context?: Json | null
          meta_purchase_claimed_at?: string | null
          meta_purchase_sent_at?: string | null
          order_number?: never
          postal_code?: string | null
          province?: string | null
          referrer_host?: string | null
          shipping_minor?: number
          status?: string
          status_updated_at?: string
          subtotal_minor: number
          total_minor: number
          utm_campaign?: string | null
          utm_content?: string | null
          utm_data?: Json | null
          utm_medium?: string | null
          utm_placement?: string | null
          utm_source?: string | null
          utm_term?: string | null
        }
        Update: {
          ad_campaign_id?: string | null
          ad_id?: string | null
          address_line1?: string
          address_line2?: string | null
          adset_id?: string | null
          channel?: string
          city?: string
          confirmed_at?: string | null
          country?: string
          created_at?: string
          currency?: string
          customer_email?: string
          customer_name?: string
          customer_phone?: string
          discount_minor?: number
          id?: string
          idempotency_key?: string
          items_summary?: string
          landing_path?: string | null
          meta_context?: Json | null
          meta_purchase_claimed_at?: string | null
          meta_purchase_sent_at?: string | null
          order_number?: never
          postal_code?: string | null
          province?: string | null
          referrer_host?: string | null
          shipping_minor?: number
          status?: string
          status_updated_at?: string
          subtotal_minor?: number
          total_minor?: number
          utm_campaign?: string | null
          utm_content?: string | null
          utm_data?: Json | null
          utm_medium?: string | null
          utm_placement?: string | null
          utm_source?: string | null
          utm_term?: string | null
        }
        Relationships: []
      }
      product_categories: {
        Row: {
          category_id: string
          is_primary: boolean
          product_id: string
        }
        ComputedFields: never
        Insert: {
          category_id: string
          is_primary?: boolean
          product_id: string
        }
        Update: {
          category_id?: string
          is_primary?: boolean
          product_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_categories_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_categories_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      product_faqs: {
        Row: {
          answer: string
          id: string
          is_enabled: boolean
          product_id: string
          question: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          answer: string
          id?: string
          is_enabled?: boolean
          product_id: string
          question: string
          sort_order?: number
        }
        Update: {
          answer?: string
          id?: string
          is_enabled?: boolean
          product_id?: string
          question?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "product_faqs_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      product_highlights: {
        Row: {
          description: string | null
          icon_key: string | null
          id: string
          is_enabled: boolean
          label: string
          product_id: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          description?: string | null
          icon_key?: string | null
          id?: string
          is_enabled?: boolean
          label: string
          product_id: string
          sort_order?: number
        }
        Update: {
          description?: string | null
          icon_key?: string | null
          id?: string
          is_enabled?: boolean
          label?: string
          product_id?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "product_highlights_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      product_media: {
        Row: {
          alt_text: string | null
          duration_seconds: number | null
          external_url: string | null
          focal_x: number | null
          focal_y: number | null
          height: number | null
          id: string
          is_primary: boolean
          is_published: boolean
          media_type: string
          mime_type: string | null
          product_id: string
          sort_order: number
          storage_bucket: string | null
          storage_path: string | null
          variant_id: string | null
          width: number | null
        }
        ComputedFields: never
        Insert: {
          alt_text?: string | null
          duration_seconds?: number | null
          external_url?: string | null
          focal_x?: number | null
          focal_y?: number | null
          height?: number | null
          id?: string
          is_primary?: boolean
          is_published?: boolean
          media_type: string
          mime_type?: string | null
          product_id: string
          sort_order?: number
          storage_bucket?: string | null
          storage_path?: string | null
          variant_id?: string | null
          width?: number | null
        }
        Update: {
          alt_text?: string | null
          duration_seconds?: number | null
          external_url?: string | null
          focal_x?: number | null
          focal_y?: number | null
          height?: number | null
          id?: string
          is_primary?: boolean
          is_published?: boolean
          media_type?: string
          mime_type?: string | null
          product_id?: string
          sort_order?: number
          storage_bucket?: string | null
          storage_path?: string | null
          variant_id?: string | null
          width?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "product_media_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_media_variant_id_product_id_fkey"
            columns: ["variant_id", "product_id"]
            isOneToOne: false
            referencedRelation: "product_variants"
            referencedColumns: ["id", "product_id"]
          },
        ]
      }
      product_option_values: {
        Row: {
          id: string
          label: string
          option_id: string
          product_id: string
          sort_order: number
          swatch_hex: string | null
          value_key: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          label: string
          option_id: string
          product_id: string
          sort_order?: number
          swatch_hex?: string | null
          value_key: string
        }
        Update: {
          id?: string
          label?: string
          option_id?: string
          product_id?: string
          sort_order?: number
          swatch_hex?: string | null
          value_key?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_option_values_option_id_product_id_fkey"
            columns: ["option_id", "product_id"]
            isOneToOne: false
            referencedRelation: "product_options"
            referencedColumns: ["id", "product_id"]
          },
        ]
      }
      product_options: {
        Row: {
          display_type: string
          id: string
          key: string
          name: string
          product_id: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          display_type: string
          id?: string
          key: string
          name: string
          product_id: string
          sort_order?: number
        }
        Update: {
          display_type?: string
          id?: string
          key?: string
          name?: string
          product_id?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "product_options_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      product_relations: {
        Row: {
          created_at: string
          is_active: boolean
          priority: number
          product_id: string
          related_product_id: string
          relation_type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          is_active?: boolean
          priority?: number
          product_id: string
          related_product_id: string
          relation_type: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          is_active?: boolean
          priority?: number
          product_id?: string
          related_product_id?: string
          relation_type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_relations_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_relations_related_product_id_fkey"
            columns: ["related_product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      product_sections: {
        Row: {
          content: NonNullable<Json>
          id: string
          is_enabled: boolean
          product_id: string
          section_type: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          content: NonNullable<Json>
          id?: string
          is_enabled?: boolean
          product_id: string
          section_type: string
          sort_order?: number
        }
        Update: {
          content?: NonNullable<Json>
          id?: string
          is_enabled?: boolean
          product_id?: string
          section_type?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "product_sections_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      product_variants: {
        Row: {
          availability_checked_at: string | null
          availability_status: string
          badge_text: string | null
          compare_at_price_minor: number | null
          created_at: string
          id: string
          inventory_mode: string
          is_active: boolean
          is_default: boolean
          option_signature: string
          pack_size: number | null
          pack_unit: string | null
          price_minor: number
          product_id: string
          shipping_profile_id: string | null
          sku: string
          sort_order: number
          specifications: NonNullable<Json>
          stock_quantity: number | null
          subtitle: string | null
          title: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          availability_checked_at?: string | null
          availability_status?: string
          badge_text?: string | null
          compare_at_price_minor?: number | null
          created_at?: string
          id?: string
          inventory_mode?: string
          is_active?: boolean
          is_default?: boolean
          option_signature: string
          pack_size?: number | null
          pack_unit?: string | null
          price_minor: number
          product_id: string
          shipping_profile_id?: string | null
          sku: string
          sort_order?: number
          specifications?: NonNullable<Json>
          stock_quantity?: number | null
          subtitle?: string | null
          title?: string | null
          updated_at?: string
        }
        Update: {
          availability_checked_at?: string | null
          availability_status?: string
          badge_text?: string | null
          compare_at_price_minor?: number | null
          created_at?: string
          id?: string
          inventory_mode?: string
          is_active?: boolean
          is_default?: boolean
          option_signature?: string
          pack_size?: number | null
          pack_unit?: string | null
          price_minor?: number
          product_id?: string
          shipping_profile_id?: string | null
          sku?: string
          sort_order?: number
          specifications?: NonNullable<Json>
          stock_quantity?: number | null
          subtitle?: string | null
          title?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_variants_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_variants_shipping_profile_id_fkey"
            columns: ["shipping_profile_id"]
            isOneToOne: false
            referencedRelation: "shipping_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          brand: string | null
          card_attribute: string | null
          created_at: string
          currency: string
          description: string | null
          extra_details: NonNullable<Json>
          id: string
          is_featured: boolean
          name: string
          published_at: string | null
          recommendation_enabled: boolean
          seo_description: string | null
          seo_title: string | null
          shipping_profile_id: string | null
          short_description: string | null
          slug: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          brand?: string | null
          card_attribute?: string | null
          created_at?: string
          currency: string
          description?: string | null
          extra_details?: NonNullable<Json>
          id?: string
          is_featured?: boolean
          name: string
          published_at?: string | null
          recommendation_enabled?: boolean
          seo_description?: string | null
          seo_title?: string | null
          shipping_profile_id?: string | null
          short_description?: string | null
          slug: string
          status?: string
          updated_at?: string
        }
        Update: {
          brand?: string | null
          card_attribute?: string | null
          created_at?: string
          currency?: string
          description?: string | null
          extra_details?: NonNullable<Json>
          id?: string
          is_featured?: boolean
          name?: string
          published_at?: string | null
          recommendation_enabled?: boolean
          seo_description?: string | null
          seo_title?: string | null
          shipping_profile_id?: string | null
          short_description?: string | null
          slug?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "products_shipping_profile_id_fkey"
            columns: ["shipping_profile_id"]
            isOneToOne: false
            referencedRelation: "shipping_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      reviews: {
        Row: {
          body: string | null
          created_at: string
          display_name: string
          id: string
          moderation_status: string
          product_id: string
          published_at: string | null
          rating: number
          title: string | null
          verified_purchase: boolean
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          created_at?: string
          display_name: string
          id?: string
          moderation_status?: string
          product_id: string
          published_at?: string | null
          rating: number
          title?: string | null
          verified_purchase?: boolean
        }
        Update: {
          body?: string | null
          created_at?: string
          display_name?: string
          id?: string
          moderation_status?: string
          product_id?: string
          published_at?: string | null
          rating?: number
          title?: string | null
          verified_purchase?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "reviews_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      shipping_profiles: {
        Row: {
          code: string | null
          created_at: string
          flat_fee_minor: number
          id: string
          is_active: boolean
          is_free_delivery: boolean
          name: string
          public_summary: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          code?: string | null
          created_at?: string
          flat_fee_minor?: number
          id?: string
          is_active?: boolean
          is_free_delivery?: boolean
          name: string
          public_summary?: string | null
          updated_at?: string
        }
        Update: {
          code?: string | null
          created_at?: string
          flat_fee_minor?: number
          id?: string
          is_active?: boolean
          is_free_delivery?: boolean
          name?: string
          public_summary?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      store_settings: {
        Row: {
          key: string
          updated_at: string
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          value: NonNullable<Json>
        }
        Update: {
          key?: string
          updated_at?: string
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      variant_option_values: {
        Row: {
          option_id: string
          product_id: string
          value_id: string
          variant_id: string
        }
        ComputedFields: never
        Insert: {
          option_id: string
          product_id: string
          value_id: string
          variant_id: string
        }
        Update: {
          option_id?: string
          product_id?: string
          value_id?: string
          variant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "variant_option_values_value_id_option_id_product_id_fkey"
            columns: ["value_id", "option_id", "product_id"]
            isOneToOne: false
            referencedRelation: "product_option_values"
            referencedColumns: ["id", "option_id", "product_id"]
          },
          {
            foreignKeyName: "variant_option_values_variant_id_product_id_fkey"
            columns: ["variant_id", "product_id"]
            isOneToOne: false
            referencedRelation: "product_variants"
            referencedColumns: ["id", "product_id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      claim_order_tracking_events: {
        Args: { p_limit?: number }
        Returns: {
          attempts: number
          claimed_at: string | null
          created_at: string
          event_id: string
          event_name: string
          event_time: string
          id: string
          last_error: string | null
          next_attempt_at: string
          order_id: string
          sent_at: string | null
          status: string
        }[]
        SetofOptions: {
          from: "*"
          to: "order_tracking_events"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      place_order: {
        Args: {
          p_channel: string
          p_customer: Json
          p_expected_total_minor: number
          p_idempotency_key: string
          p_lines: Json
        }
        Returns: Json
      }
      place_order_with_tracking: {
        Args: {
          p_channel: string
          p_customer: Json
          p_expected_total_minor: number
          p_idempotency_key: string
          p_lines: Json
          p_meta_context: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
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
  private: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
} as const
