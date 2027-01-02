# Link AmchiPDF from a Novesta website

`novesta.online` currently opens AmchiPDF itself, so there is nothing to paste yet. Use this only if `novesta.online` gets its own website later. Put the HTML in the body of its home page:

```html
<section aria-labelledby="amchipdf">
  <h2 id="amchipdf">AmchiPDF by Novesta</h2>
  <p>Free PDF, image and everyday tools. No sign-up and no watermark.</p>
  <ul>
    <li><a href="https://amchipdf.novesta.online/">All free tools</a></li>
    <li><a href="https://amchipdf.novesta.online/merge-pdf">Merge PDF</a></li>
    <li><a href="https://amchipdf.novesta.online/compress-pdf-to-200kb">Compress PDF to 200 KB</a></li>
    <li><a href="https://amchipdf.novesta.online/india-passport-photo-maker-35x45">India passport photo maker</a></li>
    <li><a href="https://amchipdf.novesta.online/guntha-to-acre-converter">Guntha to acre converter</a></li>
  </ul>
</section>
```

Put this in its `<head>`:

```html
<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "Organization",
  "name": "Novesta",
  "url": "https://novesta.online/",
  "subOrganization": {
    "@type": "Organization",
    "name": "AmchiPDF",
    "url": "https://amchipdf.novesta.online/"
  }
}
</script>
```
