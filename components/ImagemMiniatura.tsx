"use client";

type ImagemMiniaturaProps = {
  alt: string;
  foto: { miniaturaUrl: string; previewUrl: string };
};

export function ImagemMiniatura({ alt, foto }: ImagemMiniaturaProps) {
  return (
    <img
      alt={alt}
      className="aspect-square w-full bg-gray-100 object-cover"
      loading="lazy"
      onError={({ currentTarget }) => {
        // Fotos processadas antes das miniaturas só têm a prévia grande.
        if (currentTarget.src !== foto.previewUrl) {
          currentTarget.src = foto.previewUrl;
        }
      }}
      src={foto.miniaturaUrl}
    />
  );
}
