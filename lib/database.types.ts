export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never;
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      graphql: {
        Args: {
          extensions?: Json;
          operationName?: string;
          query?: string;
          variables?: Json;
        };
        Returns: Json;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
  public: {
    Tables: {
      bajas: {
        Row: {
          cantidad: number;
          creado_en: string;
          id: string;
          item_id: string | null;
          item_nombre: string;
          motivo: string;
          nota: string | null;
          owner_id: string;
          proyecto_id: string | null;
          tipo: string;
          unidad: string | null;
        };
        ComputedFields: never;
        Insert: {
          cantidad: number;
          creado_en?: string;
          id?: string;
          item_id?: string | null;
          item_nombre: string;
          motivo: string;
          nota?: string | null;
          owner_id?: string;
          proyecto_id?: string | null;
          tipo: string;
          unidad?: string | null;
        };
        Update: {
          cantidad?: number;
          creado_en?: string;
          id?: string;
          item_id?: string | null;
          item_nombre?: string;
          motivo?: string;
          nota?: string | null;
          owner_id?: string;
          proyecto_id?: string | null;
          tipo?: string;
          unidad?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "bajas_item_fkey";
            columns: ["item_id", "owner_id"];
            isOneToOne: false;
            referencedRelation: "items";
            referencedColumns: ["id", "owner_id"];
          },
          {
            foreignKeyName: "bajas_proyecto_fkey";
            columns: ["proyecto_id", "owner_id"];
            isOneToOne: false;
            referencedRelation: "proyectos";
            referencedColumns: ["id", "owner_id"];
          },
        ];
      };
      items: {
        Row: {
          actualizado_en: string;
          cantidad: number;
          categoria: string | null;
          creado_en: string;
          dado_de_baja_en: string | null;
          estado: string | null;
          foto_path: string | null;
          id: string;
          nombre: string;
          notas: string | null;
          owner_id: string;
          para_reponer: boolean | null;
          prestado_a: string | null;
          prestado_desde: string | null;
          stock_minimo: number | null;
          tipo: string;
          ubicacion_id: string | null;
          unidad: string | null;
        };
        ComputedFields: never;
        Insert: {
          actualizado_en?: string;
          cantidad?: number;
          categoria?: string | null;
          creado_en?: string;
          dado_de_baja_en?: string | null;
          estado?: string | null;
          foto_path?: string | null;
          id?: string;
          nombre: string;
          notas?: string | null;
          owner_id?: string;
          para_reponer?: never;
          prestado_a?: string | null;
          prestado_desde?: string | null;
          stock_minimo?: number | null;
          tipo?: string;
          ubicacion_id?: string | null;
          unidad?: string | null;
        };
        Update: {
          actualizado_en?: string;
          cantidad?: number;
          categoria?: string | null;
          creado_en?: string;
          dado_de_baja_en?: string | null;
          estado?: string | null;
          foto_path?: string | null;
          id?: string;
          nombre?: string;
          notas?: string | null;
          owner_id?: string;
          para_reponer?: never;
          prestado_a?: string | null;
          prestado_desde?: string | null;
          stock_minimo?: number | null;
          tipo?: string;
          ubicacion_id?: string | null;
          unidad?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "items_ubicacion_fkey";
            columns: ["ubicacion_id", "owner_id"];
            isOneToOne: false;
            referencedRelation: "ubicaciones";
            referencedColumns: ["id", "owner_id"];
          },
        ];
      };
      proyecto_materiales: {
        Row: {
          cantidad: number;
          creado_en: string;
          item_id: string;
          owner_id: string;
          proyecto_id: string;
        };
        ComputedFields: never;
        Insert: {
          cantidad: number;
          creado_en?: string;
          item_id: string;
          owner_id?: string;
          proyecto_id: string;
        };
        Update: {
          cantidad?: number;
          creado_en?: string;
          item_id?: string;
          owner_id?: string;
          proyecto_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "proyecto_materiales_item_fkey";
            columns: ["item_id", "owner_id"];
            isOneToOne: false;
            referencedRelation: "items";
            referencedColumns: ["id", "owner_id"];
          },
          {
            foreignKeyName: "proyecto_materiales_proyecto_fkey";
            columns: ["proyecto_id", "owner_id"];
            isOneToOne: false;
            referencedRelation: "proyectos";
            referencedColumns: ["id", "owner_id"];
          },
        ];
      };
      proyectos: {
        Row: {
          actualizado_en: string;
          creado_en: string;
          estado: string;
          finalizado_en: string | null;
          id: string;
          nombre: string;
          notas: string | null;
          owner_id: string;
        };
        ComputedFields: never;
        Insert: {
          actualizado_en?: string;
          creado_en?: string;
          estado?: string;
          finalizado_en?: string | null;
          id?: string;
          nombre: string;
          notas?: string | null;
          owner_id?: string;
        };
        Update: {
          actualizado_en?: string;
          creado_en?: string;
          estado?: string;
          finalizado_en?: string | null;
          id?: string;
          nombre?: string;
          notas?: string | null;
          owner_id?: string;
        };
        Relationships: [];
      };
      ubicaciones: {
        Row: {
          actualizado_en: string;
          creado_en: string;
          foto_path: string | null;
          id: string;
          nombre: string;
          owner_id: string;
          padre_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          actualizado_en?: string;
          creado_en?: string;
          foto_path?: string | null;
          id?: string;
          nombre: string;
          owner_id?: string;
          padre_id?: string | null;
        };
        Update: {
          actualizado_en?: string;
          creado_en?: string;
          foto_path?: string | null;
          id?: string;
          nombre?: string;
          owner_id?: string;
          padre_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "ubicaciones_padre_fkey";
            columns: ["padre_id", "owner_id"];
            isOneToOne: false;
            referencedRelation: "ubicaciones";
            referencedColumns: ["id", "owner_id"];
          },
        ];
      };
    };
    Views: {
      ubicaciones_con_ruta: {
        Row: {
          actualizado_en: string | null;
          creado_en: string | null;
          foto_path: string | null;
          id: string | null;
          items_directos: number | null;
          items_total: number | null;
          nombre: string | null;
          owner_id: string | null;
          padre_id: string | null;
          profundidad: number | null;
          ruta: string | null;
          ruta_ids: string[] | null;
          ruta_nombres: string[] | null;
          sububicaciones: number | null;
        };
        ComputedFields: never;
        Relationships: [];
      };
    };
    Functions: {
      actualizar_items: { Args: { p_filas: Json }; Returns: Json };
      anular_baja: { Args: { p_id: string }; Returns: undefined };
      borrar_ubicacion: { Args: { p_id: string }; Returns: Json };
      buscar: {
        Args: { texto: string };
        Returns: {
          id: string;
          item: Json;
          nombre: string;
          puntaje: number;
          ruta: string;
          tipo: string;
          ubicacion_id: string;
        }[];
      };
      convertir_en_item: { Args: { p_id: string; p_tipo: string }; Returns: Json };
      dar_de_baja: {
        Args: {
          p_cantidad?: number;
          p_item: string;
          p_motivo: string;
          p_nota?: string;
        };
        Returns: string;
      };
      deshacer_convertir_en_item: { Args: { p_snapshot: Json }; Returns: string };
      f_unaccent: { Args: { texto: string }; Returns: string };
      fijar_material: {
        Args: {
          p_cantidad: number;
          p_item: string;
          p_proyecto: string;
          p_sumar?: boolean;
        };
        Returns: number;
      };
      finalizar_proyecto: { Args: { p_id: string }; Returns: Json };
      importar: { Args: { p_datos: Json }; Returns: Json };
      mover_ubicacion: {
        Args: { p_id: string; p_nuevo_padre: string };
        Returns: undefined;
      };
      mover_ubicaciones: { Args: { p_filas: Json }; Returns: Json };
      normalizar: { Args: { texto: string }; Returns: string };
      reabrir_proyecto: { Args: { p_id: string }; Returns: undefined };
      restaurar_ubicacion: { Args: { p_snapshot: Json }; Returns: string };
      sumar_cantidad: {
        Args: { p_delta: number; p_id: string };
        Returns: number;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<
  keyof Database,
  "public"
>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
} as const;
