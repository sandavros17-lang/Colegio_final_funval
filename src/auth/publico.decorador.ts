import { SetMetadata } from '@nestjs/common';

export const ES_RUTA_PUBLICA = 'esRutaPublica';
export const Publico = () => SetMetadata(ES_RUTA_PUBLICA, true);