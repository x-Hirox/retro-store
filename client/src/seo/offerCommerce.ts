import { SITE_URL, canonicalUrl } from "./site";

/** Checkout-aligned shipping for Product Offer JSON-LD. */
export function offerShippingDetails() {
  return [
    {
      "@type": "OfferShippingDetails",
      name: "თბილისი",
      shippingRate: {
        "@type": "MonetaryAmount",
        value: "10.00",
        currency: "GEL",
      },
      shippingDestination: {
        "@type": "DefinedRegion",
        addressCountry: "GE",
        addressRegion: "Tbilisi",
      },
      deliveryTime: {
        "@type": "ShippingDeliveryTime",
        handlingTime: {
          "@type": "QuantitativeValue",
          minValue: 0,
          maxValue: 1,
          unitCode: "DAY",
        },
        transitTime: {
          "@type": "QuantitativeValue",
          minValue: 1,
          maxValue: 1,
          unitCode: "DAY",
        },
      },
    },
    {
      "@type": "OfferShippingDetails",
      name: "თბილისის შემოგარენი / პერიფერია",
      shippingRate: {
        "@type": "MonetaryAmount",
        value: "15.00",
        currency: "GEL",
      },
      shippingDestination: {
        "@type": "DefinedRegion",
        addressCountry: "GE",
        addressRegion: "Periphery",
      },
      deliveryTime: {
        "@type": "ShippingDeliveryTime",
        handlingTime: {
          "@type": "QuantitativeValue",
          minValue: 0,
          maxValue: 1,
          unitCode: "DAY",
        },
        transitTime: {
          "@type": "QuantitativeValue",
          minValue: 2,
          maxValue: 3,
          unitCode: "DAY",
        },
      },
    },
    {
      "@type": "OfferShippingDetails",
      name: "რეგიონები / სოფლები",
      shippingRate: {
        "@type": "MonetaryAmount",
        value: "15.00",
        currency: "GEL",
      },
      shippingDestination: {
        "@type": "DefinedRegion",
        addressCountry: "GE",
        addressRegion: "Regions",
      },
      deliveryTime: {
        "@type": "ShippingDeliveryTime",
        handlingTime: {
          "@type": "QuantitativeValue",
          minValue: 0,
          maxValue: 1,
          unitCode: "DAY",
        },
        transitTime: {
          "@type": "QuantitativeValue",
          minValue: 3,
          maxValue: 5,
          unitCode: "DAY",
        },
      },
    },
    {
      "@type": "OfferShippingDetails",
      name: "მაღალმთიანი",
      shippingRate: {
        "@type": "MonetaryAmount",
        value: "15.00",
        currency: "GEL",
      },
      shippingDestination: {
        "@type": "DefinedRegion",
        addressCountry: "GE",
        addressRegion: "Highland",
      },
      deliveryTime: {
        "@type": "ShippingDeliveryTime",
        handlingTime: {
          "@type": "QuantitativeValue",
          minValue: 0,
          maxValue: 1,
          unitCode: "DAY",
        },
        transitTime: {
          "@type": "QuantitativeValue",
          minValue: 5,
          maxValue: 7,
          unitCode: "DAY",
        },
      },
    },
  ];
}

/** Matches /returns: 14 calendar days; buyer pays return shipping unless our fault. */
export function merchantReturnPolicy() {
  return {
    "@type": "MerchantReturnPolicy",
    applicableCountry: "GE",
    returnPolicyCategory:
      "https://schema.org/MerchantReturnFiniteReturnWindow",
    merchantReturnDays: 14,
    returnMethod: "https://schema.org/ReturnByMail",
    returnFees: "https://schema.org/ReturnShippingFees",
    refundType: "https://schema.org/FullRefund",
    url: canonicalUrl("/returns"),
    merchantReturnLink: canonicalUrl("/returns"),
  };
}

export function productSeller() {
  return {
    "@type": "Organization",
    name: "RetroBit",
    url: SITE_URL,
  };
}

export function productBrand() {
  return {
    "@type": "Brand",
    name: "RetroBit",
  };
}
