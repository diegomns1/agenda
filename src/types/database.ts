// Tipos do banco. Escritos à mão a partir de supabase/migrations.
// Quando a CLI do Supabase estiver instalada, pode ser regenerado com:
//   supabase gen types typescript --project-id <id> > src/types/database.ts

import type { Plano, StatusConta } from "@/lib/constantes";

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type ExpedienteDia = {
  ativo: boolean;
  inicio: string; // "08:00"
  fim: string; // "18:00"
};

/** Chave = dia da semana (0 = domingo ... 6 = sábado) */
export type Expediente = Record<"0" | "1" | "2" | "3" | "4" | "5" | "6", ExpedienteDia>;

/** Origem do cadastro (anúncio da Meta, utm, consentimento de cookies). */
export type OrigemAnuncio = {
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_content?: string;
  utm_term?: string;
  fbclid?: string;
  /** cookies da Meta (_fbc, _fbp) */
  fbc?: string;
  fbp?: string;
  /** aceitou os cookies de medição (sem isso nada vai para a Meta) */
  consentiu?: boolean;
  ip?: string;
  navegador?: string;
  pagina?: string;
  capturado_em?: string;
};

export type Profile = {
  id: string;
  email: string | null;
  nome: string;
  nome_negocio: string | null;
  telefone: string | null;
  instagram: string | null;
  logo_url: string | null;
  cor_primaria: string;
  cor_secundaria: string;
  status: StatusConta;
  status_motivo: string | null;
  status_alterado_em: string | null;
  plano: Plano;
  ativa_ate: string | null; // "AAAA-MM-DD"
  expediente: Expediente;
  intervalo_grade_min: number;
  modelo_lembrete: string;
  /** Endereço do atendimento (campo {endereco} das mensagens). Migração 0018. */
  endereco: string | null;
  /** Textos do WhatsApp por situação (lembrete, confirmacao...). Vazio = padrão. Migração 0018. */
  modelos_mensagem: Partial<Record<"lembrete" | "confirmacao" | "remarcacao" | "cancelamento" | "agradecimento" | "retorno", string>>;
  /** de onde veio (anúncio, utm, consentimento) — migração 0021 */
  origem_anuncio: OrigemAnuncio | null;
  /** eventos já enviados à Meta: { lead?: data, start_trial?: data, subscribe?: data } */
  eventos_meta: Partial<
    Record<"lead" | "start_trial" | "subscribe" | "crm_cadastrou" | "crm_configurando" | "crm_usando" | "crm_assinou" | "conta_configurada", string>
  >;
  slug: string | null;
  agendamento_online: boolean;
  confirmacao_online: "automatica" | "manual";
  antecedencia_min_horas: number;
  termos_aceitos_em: string | null;
  termos_versao: string | null;
  aviso_vencimento_para: string | null; // "AAAA-MM-DD"
  /** vencimento para o qual o e-mail "sua assinatura venceu" já saiu (migração 0030) */
  aviso_vencido_para?: string | null;
  /** quando saiu a mensagem automática para quem parou de usar (migração 0034) */
  aviso_parou_em?: string | null;
  asaas_customer_id: string | null;
  asaas_subscription_id: string | null;
  plano_assinado: "essencial" | "profissional" | "premium" | null;
  cpf_cnpj: string | null;
  ramo: string | null;
  ramo_outro: string | null;
  tratamento: "ela" | "ele" | "neutro" | null;
  tema: "rosa" | "grafite" | "azul" | "verde" | "lavanda";
  /** cartão fidelidade (migração 0036) */
  fidelidade_ativa: boolean;
  fidelidade_meta: number;
  fidelidade_premio: string;
  /** a partir de que dia os atendimentos contam selo ("AAAA-MM-DD") */
  fidelidade_desde: string | null;
  created_at: string;
  updated_at: string;
};

/** Sugestão de melhoria enviada pela profissional (migração 0022). Nome/e-mail/WhatsApp copiados no envio. */
export type Sugestao = {
  id: string;
  profissional_id: string | null;
  nome: string;
  email: string | null;
  telefone: string | null;
  texto: string;
  created_at: string;
  lida_em: string | null;
};

export type Cobranca = {
  id: string;
  profissional_id: string;
  asaas_id: string;
  assinatura_id: string | null;
  plano: "essencial" | "profissional" | "premium" | null;
  valor: number;
  vencimento: string; // "AAAA-MM-DD"
  status: string;
  forma: string | null;
  link: string | null;
  pago_em: string | null;
  liberou_acesso: boolean;
  created_at: string;
  updated_at: string;
};

export type CobrancaInsert = Pick<Cobranca, "profissional_id" | "asaas_id" | "valor" | "vencimento" | "status"> &
  Partial<Omit<Cobranca, "profissional_id" | "asaas_id" | "valor" | "vencimento" | "status">>;

export type CobrancaUpdate = Partial<Omit<Cobranca, "id" | "profissional_id" | "created_at">>;

export type TipoEvento = "marcado" | "confirmado" | "recusado" | "remarcado" | "cancelado" | "excluido" | "faltou" | "concluido";

/** Histórico gravado pelo trigger `registrar_evento_agendamento` (migração 0015). */
export type AgendamentoEvento = {
  id: string;
  profissional_id: string;
  agendamento_id: string | null;
  tipo: TipoEvento;
  origem: string | null;
  cliente_id: string | null;
  cliente_nome: string | null;
  servico_nome: string | null;
  valor: number | null;
  inicio_anterior: string | null;
  fim_anterior: string | null;
  inicio: string | null;
  fim: string | null;
  vaga_dispensada_em: string | null;
  created_at: string;
};

export type ProfileUpdate = Partial<Omit<Profile, "id" | "created_at" | "updated_at">>;

export type Servico = {
  id: string;
  profissional_id: string;
  nome: string;
  duracao_min: number;
  valor: number;
  ativo: boolean;
  ordem: number;
  /** dias até lembrar a cliente de voltar (migração 0037); null = não lembra */
  retorno_dias?: number | null;
  created_at: string;
  updated_at: string;
};

export type ServicoInsert = Pick<Servico, "profissional_id" | "nome" | "duracao_min"> &
  Partial<Pick<Servico, "id" | "valor" | "ativo" | "ordem" | "retorno_dias">>;

/** Cliente que já passou do prazo de voltar para um serviço (funções retornos_*, migração 0037). */
export type RetornoPendente = {
  agendamento_id: string;
  cliente_id: string;
  cliente_nome: string;
  telefone: string | null;
  servico_nome: string;
  retorno_dias: number;
  atendido_em: string;
  vence_em: string;
  /** o envio automático tentou e não conseguiu (fica na lista para mandar na mão) */
  aviso_erro: string | null;
};

export type ServicoUpdate = Partial<Omit<Servico, "id" | "profissional_id" | "created_at" | "updated_at">>;

export type Cliente = {
  id: string;
  profissional_id: string;
  nome: string;
  telefone: string | null; // só dígitos com DDI: 5511999999999
  observacoes: string | null;
  /** respondeu "parar" ao lembrete automático (migração 0027) */
  sem_lembrete_auto?: boolean;
  /** código do link público do cartão fidelidade (migração 0036) */
  cartao_codigo: string;
  created_at: string;
  updated_at: string;
};

export type ClienteInsert = Pick<Cliente, "profissional_id" | "nome"> &
  Partial<Pick<Cliente, "id" | "telefone" | "observacoes">>;

export type ClienteUpdate = Partial<Omit<Cliente, "id" | "profissional_id" | "created_at" | "updated_at">>;

export type TipoAgendamento = "atendimento" | "bloqueio";
export type StatusAgendamento = "pendente" | "agendado" | "concluido" | "cancelado" | "faltou";
export type OrigemAgendamento = "painel" | "online";

export type Agendamento = {
  id: string;
  profissional_id: string;
  tipo: TipoAgendamento;
  cliente_id: string | null;
  cliente_nome: string | null;
  servico_id: string | null;
  servico_nome: string | null;
  valor: number | null;
  titulo: string | null;
  inicio: string; // ISO (timestamptz)
  fim: string;
  status: StatusAgendamento;
  origem: OrigemAgendamento;
  observacoes: string | null;
  lembrete_1d_enviado_em: string | null;
  lembrete_1h_enviado_em: string | null;
  cliente_avisada_em: string | null;
  /** lembrete automático pelo WhatsApp da profissional (migração 0026) */
  lembrete_auto_em: string | null;
  lembrete_auto_erro: string | null;
  /** lembrete automático de 2 horas antes (migração 0028); o de 1 dia é lembrete_auto_em */
  lembrete_2h_em: string | null;
  lembrete_2h_erro: string | null;
  /** resposta da cliente ao lembrete automático (migração 0027) */
  cliente_confirmou_em: string | null;
  resposta_cliente: string | null;
  resposta_cliente_em: string | null;
  /** aviso automático de selo do cartão fidelidade (migração 0036) */
  aviso_selo_em?: string | null;
  aviso_selo_erro?: string | null;
  /** lembrete de manutenção já dado para este atendimento (migração 0037) */
  aviso_retorno_em?: string | null;
  aviso_retorno_erro?: string | null;
  created_at: string;
  updated_at: string;
};

/** Prêmio usado (selos negativos) ou ajuste à mão no cartão fidelidade (migração 0036). */
export type FidelidadeMovimento = {
  id: string;
  profissional_id: string;
  cliente_id: string;
  tipo: "premio" | "ajuste";
  selos: number;
  agendamento_id: string | null;
  created_at: string;
};

export type AgendamentoInsert = Pick<Agendamento, "profissional_id" | "tipo" | "inicio" | "fim"> &
  Partial<Omit<Agendamento, "profissional_id" | "tipo" | "inicio" | "fim" | "created_at" | "updated_at">>;

export type AgendamentoUpdate = Partial<Omit<Agendamento, "id" | "profissional_id" | "created_at" | "updated_at">>;

export type PushSubscriptionRow = {
  id: string;
  profissional_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  user_agent: string | null;
  created_at: string;
  ultimo_uso_em: string | null;
};

export type PushSubscriptionInsert = Pick<PushSubscriptionRow, "profissional_id" | "endpoint" | "p256dh" | "auth"> &
  Partial<Pick<PushSubscriptionRow, "id" | "user_agent" | "ultimo_uso_em">>;

export type PushSubscriptionUpdate = Partial<Omit<PushSubscriptionRow, "id" | "profissional_id" | "created_at">>;

/** Pessoa que escreveu no WhatsApp oficial (card da Central do WhatsApp). */
export type WhatsappContato = {
  telefone: string;
  nome_whatsapp: string | null;
  nome: string | null;
  ramo: string | null;
  profissional_id: string | null;
  etapa: "robo" | "link" | "cadastrou" | "assinou" | "sem_resposta" | "spam"; // "spam": migração 0033
  atendimento: "robo" | "precisa" | "humano";
  motivo_ajuda: string | null;
  origem: Json | null;
  nao_lidas: number;
  ia_usada: boolean;
  ia_dia: string | null;
  ia_mensagens_dia: number;
  ia_custo_usd: number;
  criado_em: string;
  ultima_msg_em: string;
  ultima_do_contato_em: string | null;
  bloqueado: boolean;
  bloqueado_em: string | null;
};

export type TipoMensagemWhatsapp = "texto" | "imagem" | "audio" | "video" | "documento" | "figurinha" | "localizacao" | "contato" | "outro";

export type WhatsappMensagem = {
  id: number;
  telefone: string;
  de: "contato" | "robo" | "equipe" | "sistema";
  texto: string;
  wamid: string | null;
  criado_em: string;
  tipo: TipoMensagemWhatsapp;
  midia_path: string | null;
  midia_mime: string | null;
  midia_nome: string | null;
  midia_bytes: number | null;
  transcricao: string | null;
  status: "enviada" | "entregue" | "lida" | "falhou" | null;
  /** por que a Meta não entregou (migração 0031) */
  erro?: string | null;
};

/** "Criar com IA" nos Stories: um pedido de imagem (migração 0029). */
export type ImagemIA = {
  id: string;
  profissional_id: string;
  conversa_id: string;
  pedido: string;
  anexos: number;
  estado: "gerando" | "pronta" | "erro";
  erro: string | null;
  imagem_path: string | null;
  tokens: number | null;
  criado_em: string;
  pronta_em: string | null;
};

/** WhatsApp da própria profissional conectado pela Evolution API (migração 0025). */
export type WhatsappConexao = {
  profissional_id: string;
  instancia: string;
  estado: "desconectado" | "conectando" | "conectado";
  numero: string | null;
  nome_perfil: string | null;
  aceite_risco_em: string | null;
  conectado_em: string | null;
  desconectado_em: string | null;
  motivo_queda: string | null;
  aviso_queda_em: string | null;
  /** lembrete automático ligado e quantas horas antes (24, 12, 3 ou 2), migração 0026 */
  lembrete_ativo: boolean;
  lembrete_horas: number;
  /** 1 = só conexão; 2 = conexão + respostas (migração 0027) */
  avisos_versao: number;
  atualizado_em: string;
};

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: Profile;
        Insert: Pick<Profile, "id" | "nome"> & Partial<Profile>;
        Update: ProfileUpdate;
        Relationships: [];
      };
      servicos: {
        Row: Servico;
        Insert: ServicoInsert;
        Update: ServicoUpdate;
        Relationships: [];
      };
      clientes: {
        Row: Cliente;
        Insert: ClienteInsert;
        Update: ClienteUpdate;
        Relationships: [];
      };
      agendamentos: {
        Row: Agendamento;
        Insert: AgendamentoInsert;
        Update: AgendamentoUpdate;
        Relationships: [];
      };
      push_subscriptions: {
        Row: PushSubscriptionRow;
        Insert: PushSubscriptionInsert;
        Update: PushSubscriptionUpdate;
        Relationships: [];
      };
      cobrancas: {
        Row: Cobranca;
        Insert: CobrancaInsert;
        Update: CobrancaUpdate;
        Relationships: [];
      };
      sugestoes: {
        Row: Sugestao;
        Insert: {
          profissional_id: string;
          nome: string;
          email?: string | null;
          telefone?: string | null;
          texto: string;
        };
        Update: { lida_em?: string | null };
        Relationships: [];
      };
      assistente_uso: {
        Row: {
          profissional_id: string;
          dia: string;
          mensagens: number;
          tokens_entrada: number;
          tokens_saida: number;
          custo_usd: number;
          updated_at: string;
        };
        Insert: {
          profissional_id: string;
          dia: string;
          mensagens?: number;
          tokens_entrada?: number;
          tokens_saida?: number;
          custo_usd?: number;
          updated_at?: string;
        };
        Update: Partial<{ mensagens: number; tokens_entrada: number; tokens_saida: number; custo_usd: number; updated_at: string }>;
        Relationships: [];
      };
      whatsapp_vinculos: {
        Row: { profissional_id: string; telefone: string; conectado_em: string };
        Insert: { profissional_id: string; telefone: string; conectado_em?: string };
        Update: Partial<{ telefone: string; conectado_em: string }>;
        Relationships: [];
      };
      imagens_ia: {
        Row: ImagemIA;
        Insert: Partial<ImagemIA> & { profissional_id: string; conversa_id: string; pedido: string };
        Update: Partial<Omit<ImagemIA, "id" | "profissional_id">>;
        Relationships: [];
      };
      whatsapp_conexoes: {
        Row: WhatsappConexao;
        Insert: Partial<WhatsappConexao> & { profissional_id: string; instancia: string };
        Update: Partial<Omit<WhatsappConexao, "profissional_id">>;
        Relationships: [];
      };
      whatsapp_codigos: {
        Row: { profissional_id: string; codigo: string; expira_em: string };
        Insert: { profissional_id: string; codigo: string; expira_em: string };
        Update: Partial<{ codigo: string; expira_em: string }>;
        Relationships: [];
      };
      whatsapp_conversa: {
        Row: { id: number; profissional_id: string; papel: "voce" | "assistente"; texto: string; criado_em: string };
        Insert: { profissional_id: string; papel: "voce" | "assistente"; texto: string; criado_em?: string };
        Update: Partial<{ texto: string }>;
        Relationships: [];
      };
      whatsapp_propostas: {
        Row: { id: string; profissional_id: string; dados: Json; situacao: "pendente" | "confirmada" | "recusada" | "erro" | "vencida"; criada_em: string };
        Insert: { id?: string; profissional_id: string; dados: Json; situacao?: "pendente" | "confirmada" | "recusada" | "erro" | "vencida"; criada_em?: string };
        Update: Partial<{ situacao: "pendente" | "confirmada" | "recusada" | "erro" | "vencida" }>;
        Relationships: [];
      };
      whatsapp_contatos: {
        Row: WhatsappContato;
        Insert: Pick<WhatsappContato, "telefone"> & Partial<WhatsappContato>;
        Update: Partial<Omit<WhatsappContato, "telefone">>;
        Relationships: [];
      };
      ativacao_envios: {
        Row: {
          id: number;
          profissional_id: string;
          tipo: "ajuda_inicio" | "feedback_teste" | "parou" | "oferta" | "ajuda_teste";
          canal: "whatsapp" | "email";
          ok: boolean;
          erro: string | null;
          manual: boolean;
          enviado_em: string;
          /** id da mensagem na Meta (migração 0031) */
          wamid?: string | null;
        };
        Insert: {
          profissional_id: string;
          tipo: "ajuda_inicio" | "feedback_teste" | "parou" | "oferta" | "ajuda_teste";
          canal: "whatsapp" | "email";
          ok?: boolean;
          erro?: string | null;
          manual?: boolean;
          enviado_em?: string;
          wamid?: string | null;
        };
        Update: Partial<{ ok: boolean; erro: string | null }>;
        Relationships: [];
      };
      /** desconto na 1ª mensalidade (campanha, migração 0035): só o servidor escreve */
      ofertas: {
        Row: {
          profissional_id: string;
          desconto: number;
          valida_ate: string;
          criada_em: string;
          aplicada_em: string | null;
          plano: string | null;
          restaurada_em: string | null;
        };
        Insert: {
          profissional_id: string;
          desconto?: number;
          valida_ate: string;
          criada_em?: string;
          aplicada_em?: string | null;
          plano?: string | null;
          restaurada_em?: string | null;
        };
        Update: Partial<{ desconto: number; valida_ate: string; aplicada_em: string | null; plano: string | null; restaurada_em: string | null }>;
        Relationships: [];
      };
      whatsapp_mensagens: {
        Row: WhatsappMensagem;
        Insert: Pick<WhatsappMensagem, "telefone" | "de" | "texto"> & Partial<Omit<WhatsappMensagem, "id">>;
        Update: Partial<Omit<WhatsappMensagem, "id" | "telefone">>;
        Relationships: [];
      };
      whatsapp_recebidas: {
        Row: { wamid: string; recebida_em: string };
        Insert: { wamid: string; recebida_em?: string };
        Update: Partial<{ recebida_em: string }>;
        Relationships: [];
      };
      fidelidade_movimentos: {
        Row: FidelidadeMovimento;
        Insert: Pick<FidelidadeMovimento, "profissional_id" | "cliente_id" | "tipo" | "selos"> & Partial<Pick<FidelidadeMovimento, "agendamento_id">>;
        Update: Record<string, never>;
        Relationships: [];
      };
      agendamento_eventos: {
        Row: AgendamentoEvento;
        Insert: Pick<AgendamentoEvento, "profissional_id" | "tipo"> & Partial<AgendamentoEvento>;
        Update: Partial<Pick<AgendamentoEvento, "vaga_dispensada_em">>;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      is_admin: {
        Args: Record<string, never>;
        Returns: boolean;
      };
      perfil_publico: {
        Args: { p_slug: string };
        Returns: Json;
      };
      retornos_pendentes: {
        Args: Record<string, never>;
        Returns: RetornoPendente[];
      };
      retornos_calcular: {
        Args: { p_profissional: string };
        Returns: RetornoPendente[];
      };
      fidelidade_selos: {
        Args: { p_clientes: string[] };
        Returns: { cliente_id: string; selos: number }[];
      };
      fidelidade_calcular: {
        Args: { p_profissional: string; p_clientes: string[] };
        Returns: { cliente_id: string; selos: number }[];
      };
      cartao_fidelidade: {
        Args: { p_codigo: string };
        Returns: Json;
      };
      horarios_ocupados: {
        Args: { p_slug: string; p_inicio: string; p_fim: string };
        Returns: { inicio: string; fim: string }[];
      };
      criar_agendamento_online: {
        Args: {
          p_slug: string;
          p_servico_id: string;
          p_inicio: string;
          p_nome: string;
          p_telefone: string;
          p_observacoes?: string | null;
        };
        Returns: Json;
      };
      gerar_slug: {
        Args: { texto: string };
        Returns: string | null;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
