import React, { createContext, useContext, useState, useEffect } from 'react';
import { Product, CartItem } from '../types';
import { precioDeColor } from '../utils/precios';

/** 'store' = tienda pública; 'reseller' = sección de revendedores (precio mayorista). */
export type CartChannel = 'store' | 'reseller';

interface CartContextType {
  /** De qué catálogo es este carrito: cambia links, textos y a dónde se envía el pedido. */
  channel: CartChannel;
  items: CartItem[];
  totalItems: number;
  totalAmount: number;
  isCartDrawerOpen: boolean;
  openCartDrawer: () => void;
  closeCartDrawer: () => void;
  addToCart: (product: Product, quantity?: number, selectedColor?: string) => void;
  removeFromCart: (productId: string, selectedColor?: string) => void;
  updateQuantity: (productId: string, quantity: number, selectedColor?: string) => void;
  clearCart: () => void;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

const CART_STORAGE_KEY = 'terra_cart_items';

interface CartProviderProps {
  children: React.ReactNode;
  /** Revendedores usa un carrito aparte: nunca se mezclan precios mayoristas con los de la tienda. */
  channel?: CartChannel;
  storageKey?: string;
}

export const CartProvider: React.FC<CartProviderProps> = ({ children, channel = 'store', storageKey = CART_STORAGE_KEY }) => {
  const [items, setItems] = useState<CartItem[]>(() => {
    const saved = localStorage.getItem(storageKey);
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {
        return [];
      }
    }
    return [];
  });

  const [isCartDrawerOpen, setIsCartDrawerOpen] = useState(false);

  useEffect(() => {
    localStorage.setItem(storageKey, JSON.stringify(items));
  }, [items, storageKey]);

  const addToCart = (product: Product, quantity = 1, selectedColor?: string) => {
    setItems((prevItems) => {
      const existingIndex = prevItems.findIndex(
        (item) => item.product.id === product.id && item.selectedColor === selectedColor
      );
      if (existingIndex > -1) {
        const updated = [...prevItems];
        const newQty = updated[existingIndex].quantity + quantity;
        updated[existingIndex] = {
          ...updated[existingIndex],
          quantity: newQty,
          subtotal: newQty * precioDeColor(product, selectedColor),
        };
        return updated;
      } else {
        return [
          ...prevItems,
          {
            product,
            quantity,
            subtotal: quantity * precioDeColor(product, selectedColor),
            selectedColor,
          },
        ];
      }
    });
  };

  const removeFromCart = (productId: string, selectedColor?: string) => {
    setItems((prev) =>
      prev.filter(
        (item) => !(item.product.id === productId && (!selectedColor || item.selectedColor === selectedColor))
      )
    );
  };

  const updateQuantity = (productId: string, quantity: number, selectedColor?: string) => {
    if (quantity <= 0) {
      removeFromCart(productId, selectedColor);
      return;
    }
    setItems((prev) =>
      prev.map((item) => {
        if (item.product.id === productId && (!selectedColor || item.selectedColor === selectedColor)) {
          return {
            ...item,
            quantity,
            subtotal: quantity * precioDeColor(item.product, item.selectedColor),
          };
        }
        return item;
      })
    );
  };

  const clearCart = () => {
    setItems([]);
  };

  const totalItems = items.reduce((acc, item) => acc + item.quantity, 0);
  const totalAmount = items.reduce((acc, item) => acc + item.subtotal, 0);

  const openCartDrawer = () => setIsCartDrawerOpen(true);
  const closeCartDrawer = () => setIsCartDrawerOpen(false);

  return (
    <CartContext.Provider
      value={{
        channel,
        items,
        totalItems,
        totalAmount,
        isCartDrawerOpen,
        openCartDrawer,
        closeCartDrawer,
        addToCart,
        removeFromCart,
        updateQuantity,
        clearCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart debe utilizarse dentro de un CartProvider');
  }
  return context;
};
