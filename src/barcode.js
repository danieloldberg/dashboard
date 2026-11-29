import {
  MultiFormatReader, BarcodeFormat, DecodeHintType, BinaryBitmap,
  HybridBinarizer, HTMLCanvasElementLuminanceSource,
  NotFoundException, ChecksumException, FormatException
} from '@zxing/library';

// Native BarcodeDetector is optional. This local decoder also works with
// photographs and older WebViews without dynamic import or WebAssembly.
window.AuraCreateBarcodeReader = function () {
  const reader = new MultiFormatReader();
  const hints = new Map();
  hints.set(DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.EAN_13, BarcodeFormat.EAN_8, BarcodeFormat.UPC_A, BarcodeFormat.UPC_E]);
  hints.set(DecodeHintType.TRY_HARDER, true);
  return {
    async detect(source) {
      let canvas = source;
      if (!source.getContext) {
        canvas = document.createElement('canvas');
        canvas.width = source.videoWidth || source.naturalWidth || source.width;
        canvas.height = source.videoHeight || source.naturalHeight || source.height;
        if (!canvas.width || !canvas.height) return [];
        canvas.getContext('2d').drawImage(source, 0, 0, canvas.width, canvas.height);
      }
      try {
        const image = new BinaryBitmap(new HybridBinarizer(new HTMLCanvasElementLuminanceSource(canvas)));
        return [{ rawValue: reader.decode(image, hints).getText() }];
      } catch (error) {
        if (error instanceof NotFoundException || error instanceof ChecksumException || error instanceof FormatException) return [];
        throw error;
      } finally { reader.reset(); }
    }
  };
};
