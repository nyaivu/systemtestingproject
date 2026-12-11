import { Cart } from "../src/cart.js";
import { StockLedger } from "../src/inventory.js";
export const COFFEE = "5901234123457";
export const SANDWICH = "4006381333931";
export const MILK = "6291041500213";
export const CIDER = "8806094431100";
export const CHIPS = "0123456789050";
export const SHOT = "1234567890128";
export const NOTEBOOK = "9789251234563";
export const TODAY = "2026-08-15";
export const makeCart = () => new Cart();
export const makeStockedCart = () => {
  const cart = new Cart();
  cart.add(COFFEE, 2);
  cart.add(SANDWICH);
  cart.add(CHIPS, 3);
  return cart;
};
export const makeLedger = () =>
  new StockLedger({ [COFFEE]: 40, [SANDWICH]: 10, [MILK]: 6, [CIDER]: 12 });
