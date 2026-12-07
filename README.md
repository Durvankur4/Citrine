# Citrine

The app is still in its initial stage fell free to contact me! i'm trying to make it opensource

Citrine is a small, privacy-first collection of browser-local utilities. It is inspired by the fast dashboard and command-palette workflow of modern utility sites, but uses original branding, visuals, and implementation. There are no sponsor placements or sponsor copy.

## Included tools

1. JSON Formatter & Validator
2. Base64 Encode / Decode
3. UUID Generator
4. Unix Timestamp Converter
5. Password Generator
6. QR Code Generator
7. Regex Tester
8. JWT Decoder
9. Hash Generator
10. URL Encode / Decode

The first release uses curated published popularity signals rather than claiming a universal traffic ranking. [CleanDev Tools](https://cleandev.tools/) and [Rich Dev Tools](https://richdevtools.com/) publish popular-tool lists that overlap with nine of these tools; URL encoding completes the practical, browser-local starter set. The app also makes clear that JWT decoding does not verify a signature.

## Run and test

No install or build step is required.

```sh
npm test
python3 -m http.server 4173
```

Then open `http://localhost:4173`.

## Privacy

Tool input is processed in the browser. The QR renderer is bundled locally from the [qrcode](https://github.com/soldair/node-qrcode) package (MIT); QR content is generated locally and is not sent to a service.


<img width="1352" height="878" alt="Screenshot 2026-12-07 at 4 25 16 PM" src="https://github.com/user-attachments/assets/7e2be2f9-42a7-43e8-bdc7-d631d2198ed8" />
