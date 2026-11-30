import React from "react";
import { Platform, useWindowDimensions } from "react-native";
import Modal, { ModalProps } from "react-native-modal";

/**
 * Envoltorio de `react-native-modal` que arregla el fondo oscuro en la web (PWA de iOS).
 *
 * La librería fija el alto/ancho del fondo con `Dimensions.get("window")` al montar y solo lo
 * actualiza con un evento que react-native-web no emite; en Safari/PWA ese valor queda desfasado
 * (barras del navegador, indicador de inicio…) y el fondo oscuro no llega hasta abajo del todo.
 * En web se usa `100%` de alto (el contenedor del Modal ya es de pantalla completa) y el ancho
 * se mantiene al día con `useWindowDimensions`. En nativo no cambia nada.
 */
export default function AppModal(props: Partial<ModalProps> & { children?: React.ReactNode }) {
  const { width } = useWindowDimensions();
  if (Platform.OS !== "web") return <Modal {...(props as ModalProps)} />;
  return <Modal deviceWidth={width} deviceHeight={"100%" as unknown as number} {...(props as ModalProps)} />;
}
