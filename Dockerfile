# Vaguinha no Easypanel (23/12/2026).
# Os construtores automáticos do Easypanel instalam um Node antigo demais para o Next 16;
# aqui a versão fica fixa no Node 22 oficial (a mesma linha que rodava na VPS com o pm2).
FROM node:22-bookworm-slim

WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

# Dependências primeiro: só reinstala quando o package-lock mudar.
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY . .

# Valores públicos que o Next embute no build (vão para o navegador de qualquer forma).
# O Easypanel passa as variáveis do serviço como argumentos de build; as chaves secretas
# NÃO entram aqui: elas chegam só quando o contêiner liga.
ARG NEXT_PUBLIC_APP_URL
ARG NEXT_PUBLIC_SUPABASE_URL
ARG NEXT_PUBLIC_SUPABASE_ANON_KEY
ARG NEXT_PUBLIC_VAPID_PUBLIC_KEY
ARG NEXT_PUBLIC_EMAIL_CONTATO
ARG NEXT_PUBLIC_OPERADOR
ARG NEXT_PUBLIC_SUPORTE_WHATSAPP
ENV NEXT_PUBLIC_APP_URL=$NEXT_PUBLIC_APP_URL \
    NEXT_PUBLIC_SUPABASE_URL=$NEXT_PUBLIC_SUPABASE_URL \
    NEXT_PUBLIC_SUPABASE_ANON_KEY=$NEXT_PUBLIC_SUPABASE_ANON_KEY \
    NEXT_PUBLIC_VAPID_PUBLIC_KEY=$NEXT_PUBLIC_VAPID_PUBLIC_KEY \
    NEXT_PUBLIC_EMAIL_CONTATO=$NEXT_PUBLIC_EMAIL_CONTATO \
    NEXT_PUBLIC_OPERADOR=$NEXT_PUBLIC_OPERADOR \
    NEXT_PUBLIC_SUPORTE_WHATSAPP=$NEXT_PUBLIC_SUPORTE_WHATSAPP

RUN NODE_OPTIONS=--max-old-space-size=2048 npm run build

ENV NODE_ENV=production
EXPOSE 3000
# 0.0.0.0: dentro do contêiner o proxy do Easypanel chega pela rede, não por localhost.
CMD ["node", "node_modules/next/dist/bin/next", "start", "-p", "3000", "-H", "0.0.0.0"]
