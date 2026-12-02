import { useEffect, useState } from 'react';
import { colorService } from '../services/colorService';

/** Foto de textura de cada color del admin, por id. Se pide una sola vez para toda la página. */
type Texturas = Map<string, string>;

let pedido: Promise<Texturas> | null = null;
let ultimas: Texturas = new Map();

function cargar(): Promise<Texturas> {
  if (!pedido) {
    pedido = colorService
      .getActive()
      .then((colores) => {
        ultimas = new Map(colores.filter((c) => c.image).map((c) => [c.id, c.image as string]));
        return ultimas;
      })
      .catch(() => ultimas);
  }
  return pedido;
}

export function useColorTextures(): Texturas {
  const [texturas, setTexturas] = useState<Texturas>(ultimas);
  useEffect(() => {
    let vivo = true;
    cargar().then((t) => vivo && setTexturas(t));
    return () => {
      vivo = false;
    };
  }, []);
  return texturas;
}
