import type { NextConfig } from "next";

const config: NextConfig = {
  experimental: {
    // Voltar a uma tela vista há menos de 30 s não espera o servidor. As ações e os envios limpam esse cache.
    staleTimes: { dynamic: 30 },
  },
};

export default config;
