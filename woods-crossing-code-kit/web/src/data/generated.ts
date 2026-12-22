/* generated; excluded from immutable kit digest */
import type { SiteFacts, VerifiedContent } from "./siteTypes";
export interface PublicConfig { kitVersion:string; property:{name:string;shortName:string;slug:string}; identity:{canonicalOrigin:string;domains:string[];legacyOrigins:string[]}; nap:{streetAddress:string;locality:string;region:string;postalCode:string;country:string;phone:string;timezone:string}; brand:any; leasing:any; seo:{defaultTitleSuffix:string;defaultDescription:string;ogSiteName:string}; analytics:{ga4MeasurementId:string;utmStorageKey:string} }
export const config:PublicConfig={
  "kitVersion": "kit-v2.2.0",
  "property": {
    "name": "Example Property Apartments",
    "shortName": "Example Property",
    "slug": "example-property"
  },
  "identity": {
    "canonicalOrigin": "https://www.example-property.invalid",
    "domains": [
      "example-property.invalid",
      "www.example-property.invalid"
    ],
    "legacyOrigins": []
  },
  "nap": {
    "streetAddress": "100 Example Avenue",
    "locality": "Example City",
    "region": "UT",
    "postalCode": "84000",
    "country": "US",
    "phone": "+18015550100",
    "timezone": "America/Denver"
  },
  "brand": {
    "designDirection": "Operator-approved property design direction",
    "tokens": {
      "colors": {},
      "fonts": {}
    },
    "logoAssets": [],
    "reuseRightsConfirmed": false
  },
  "leasing": {
    "facts": {}
  },
  "seo": {
    "defaultTitleSuffix": "| Example Property",
    "defaultDescription": "Official information for Example Property.",
    "ogSiteName": "Example Property"
  },
  "analytics": {
    "ga4MeasurementId": "G-EXAMPLE000",
    "utmStorageKey": "example_property_utm"
  }
};
export const verifiedContent:VerifiedContent={
  "manifestVersion": "1.0.0",
  "propertySlug": "example-property",
  "status": "APPROVED",
  "reviewedBy": "Fictional kit fixture reviewer",
  "reviewedAt": "2026-08-18T00:00:00Z",
  "provenance": {
    "source": "Explicitly fictional kit release fixture",
    "rightsConfirmed": true
  },
  "home": {
    "heading": "Find your next home",
    "description": "Explore the fictional Example Property kit release fixture."
  },
  "amenities": [
    {
      "title": "Resident lounge",
      "description": "Fictional fixture amenity used only for kit validation."
    }
  ],
  "neighborhood": [
    {
      "title": "Example district",
      "description": "Fictional fixture neighborhood content."
    }
  ],
  "gallery": [
    {
      "src": "/images/example.svg",
      "alt": "Fictional Example Property exterior illustration",
      "width": 1200,
      "height": 800,
      "category": "Community"
    }
  ],
  "floorPlans": [
    {
      "id": "fixture-one",
      "slug": "fixture-one",
      "name": "Fixture One",
      "beds": 1,
      "baths": 1,
      "sqft": 700,
      "image": "/images/example-floor-plan.svg"
    }
  ],
  "facts": {
    "officeHours": "Monday to Friday, 9:00 AM to 5:00 PM (fictional)",
    "leasingEmail": "leasing@example.invalid",
    "totalHomes": 12
  },
  "fees": {
    "confirmedOn": "2026-08-18",
    "pricingRule": "Fictional fixture rule: advertised rent is base rent and does not include the monthly charges below.",
    "monthly": [
      {
        "id": "utility-fee",
        "label": "Monthly utility fee",
        "shortLabel": "utility fee",
        "requiredWithRent": true,
        "amounts": [
          {
            "amount": 11,
            "per": "month",
            "bedrooms": [
              0,
              1
            ]
          },
          {
            "amount": 22,
            "per": "month",
            "bedrooms": [
              2
            ]
          }
        ]
      }
    ],
    "moveIn": [
      {
        "id": "security-deposit",
        "label": "Security deposit",
        "amounts": [
          {
            "amount": 0
          }
        ]
      },
      {
        "id": "application-fee",
        "label": "Application fee",
        "amounts": [
          {
            "amount": 33,
            "per": "applicant"
          }
        ],
        "refundable": false
      },
      {
        "id": "admin-fee",
        "label": "Administrative fee",
        "amounts": [
          {
            "amount": 44,
            "per": "apartment"
          }
        ],
        "refundable": false
      }
    ],
    "parkingStorage": [
      {
        "id": "parking",
        "label": "Parking",
        "amounts": [
          {
            "amount": 55,
            "per": "space each month"
          }
        ],
        "note": "Subject to availability."
      },
      {
        "id": "storage",
        "label": "Storage",
        "text": "Not offered"
      }
    ],
    "insurance": {
      "items": [
        {
          "id": "renters-insurance",
          "label": "Renter's liability insurance",
          "text": "Required"
        }
      ],
      "disclosure": "Fictional fixture wording: residents provide proof of liability coverage before move-in."
    },
    "includedInRent": [
      "Fixture trash service"
    ],
    "residentPaidUtilities": [
      "Fixture electricity"
    ]
  },
  "pets": {
    "policy": {
      "accepted": true,
      "title": "Fixture pet policy",
      "description": "Fictional pet policy used only to validate the kit.",
      "headline": "Pets are welcome at the fixture",
      "intro": "This fictional policy validates the pet policy page.",
      "points": [
        "Every fixture pet is registered before it moves in."
      ],
      "faqs": [
        {
          "question": "Is this a real pet policy?",
          "answer": "No. It is a fictional kit fixture."
        }
      ]
    },
    "fees": [
      {
        "id": "pet-fee",
        "label": "One-time pet fee",
        "amounts": [
          {
            "amount": 66,
            "per": "pet"
          }
        ],
        "refundable": false
      },
      {
        "id": "pet-rent",
        "label": "Monthly pet rent",
        "amounts": [
          {
            "amount": 7,
            "per": "pet each month"
          }
        ]
      },
      {
        "id": "pet-deposit",
        "label": "Pet deposit",
        "amounts": [
          {
            "amount": 0
          }
        ]
      }
    ]
  },
  "faqs": [
    {
      "question": "How is this fixture used?",
      "answer": "Only to validate the property-neutral production kit."
    }
  ],
  "knowledge": [
    {
      "slug": "fixture-renting-guide",
      "title": "Fixture renting guide",
      "excerpt": "Fictional release content.",
      "content": "This fictional article validates article routing and prerendering."
    }
  ],
  "blog": [
    {
      "slug": "fixture-update",
      "title": "Fixture property update",
      "excerpt": "Fictional release update.",
      "content": "This fictional post validates blog routing and prerendering."
    }
  ],
  "neighborhoodGuides": [
    {
      "slug": "fixture-area-guide",
      "title": "Fixture area guide",
      "excerpt": "Fictional area information.",
      "content": "This fictional guide validates neighborhood guide routing."
    }
  ],
  "legacyRedirects": [
    {
      "from": "/old-home",
      "to": "/"
    }
  ]
};
export const siteFacts:SiteFacts={
  "routes": [
    {
      "path": "/",
      "label": "Home",
      "kind": "page"
    },
    {
      "path": "/floor-plans",
      "label": "Floor Plans",
      "kind": "page"
    },
    {
      "path": "/amenities",
      "label": "Amenities",
      "kind": "page"
    },
    {
      "path": "/neighborhood",
      "label": "Neighborhood",
      "kind": "page"
    },
    {
      "path": "/gallery",
      "label": "Gallery",
      "kind": "page"
    },
    {
      "path": "/fees",
      "label": "Fees and Costs",
      "kind": "page"
    },
    {
      "path": "/pet-policy",
      "label": "Pet Policy",
      "kind": "page"
    },
    {
      "path": "/faqs",
      "label": "FAQs",
      "kind": "page"
    },
    {
      "path": "/contact",
      "label": "Contact",
      "kind": "page"
    },
    {
      "path": "/knowledge",
      "label": "Knowledge Center",
      "kind": "page"
    },
    {
      "path": "/blog",
      "label": "Blog",
      "kind": "page"
    },
    {
      "path": "/neighborhood-guides",
      "label": "Neighborhood Guides",
      "kind": "page"
    },
    {
      "path": "/floor-plans/fixture-one",
      "label": "Fixture One",
      "kind": "floor-plan"
    },
    {
      "path": "/knowledge/fixture-renting-guide",
      "label": "Fixture renting guide",
      "kind": "answer"
    },
    {
      "path": "/blog/fixture-update",
      "label": "Fixture property update",
      "kind": "blog"
    },
    {
      "path": "/neighborhood-guides/fixture-area-guide",
      "label": "Fixture area guide",
      "kind": "neighborhood-guide"
    }
  ],
  "pets": {
    "standard": null,
    "accepted": true,
    "title": "Fixture pet policy",
    "description": "Fictional pet policy used only to validate the kit.",
    "headline": "Pets are welcome at the fixture",
    "intro": "This fictional policy validates the pet policy page.",
    "points": [
      "Every fixture pet is registered before it moves in."
    ],
    "faqs": [
      {
        "question": "Is this a real pet policy?",
        "answer": "No. It is a fictional kit fixture."
      }
    ],
    "feeLines": [
      {
        "id": "pet-fee",
        "label": "One-time pet fee",
        "value": "$66 per pet, non-refundable",
        "note": null
      },
      {
        "id": "pet-rent",
        "label": "Monthly pet rent",
        "value": "$7 per pet each month",
        "note": null
      },
      {
        "id": "pet-deposit",
        "label": "Pet deposit",
        "value": "None ($0)",
        "note": null
      }
    ],
    "assistanceAnimalNote": "Assistance animals (service animals and approved emotional support animals) are not pets, so pet fees, pet rent and pet deposits do not apply to them.",
    "cityLicense": null,
    "dogAmenities": [],
    "offLeashAreas": []
  },
  "fees": {
    "confirmedOn": "2026-08-18",
    "pricingRule": "Fictional fixture rule: advertised rent is base rent and does not include the monthly charges below.",
    "sections": [
      {
        "id": "every-month",
        "heading": "Every month",
        "lines": [
          {
            "id": "utility-fee",
            "label": "Monthly utility fee",
            "value": "$11 per month (studio and one-bedroom); $22 per month (two-bedroom)",
            "note": null
          }
        ],
        "note": null
      },
      {
        "id": "move-in",
        "heading": "One time, to apply and move in",
        "lines": [
          {
            "id": "security-deposit",
            "label": "Security deposit",
            "value": "No security deposit ($0)",
            "note": null
          },
          {
            "id": "application-fee",
            "label": "Application fee",
            "value": "$33 per applicant, non-refundable",
            "note": null
          },
          {
            "id": "admin-fee",
            "label": "Administrative fee",
            "value": "$44 per apartment, non-refundable",
            "note": null
          }
        ],
        "note": null
      },
      {
        "id": "parking-storage",
        "heading": "Parking and storage",
        "lines": [
          {
            "id": "parking",
            "label": "Parking",
            "value": "$55 per space each month",
            "note": "Subject to availability."
          },
          {
            "id": "storage",
            "label": "Storage",
            "value": "Not offered",
            "note": null
          }
        ],
        "note": null
      },
      {
        "id": "pets",
        "heading": "Pets",
        "lines": [
          {
            "id": "pet-fee",
            "label": "One-time pet fee",
            "value": "$66 per pet, non-refundable",
            "note": null
          },
          {
            "id": "pet-rent",
            "label": "Monthly pet rent",
            "value": "$7 per pet each month",
            "note": null
          },
          {
            "id": "pet-deposit",
            "label": "Pet deposit",
            "value": "None ($0)",
            "note": null
          }
        ],
        "note": "Assistance animals (service animals and approved emotional support animals) are not pets, so pet fees, pet rent and pet deposits do not apply to them."
      },
      {
        "id": "insurance",
        "heading": "Renter's insurance",
        "lines": [
          {
            "id": "renters-insurance",
            "label": "Renter's liability insurance",
            "value": "Required",
            "note": null
          }
        ],
        "note": "Fictional fixture wording: residents provide proof of liability coverage before move-in."
      }
    ],
    "includedInRent": [
      "Fixture trash service"
    ],
    "residentPaidUtilities": [
      "Fixture electricity"
    ],
    "faqs": [
      {
        "question": "What do I pay each month besides rent?",
        "answer": "Monthly utility fee: $11 per month (studio and one-bedroom); $22 per month (two-bedroom)."
      },
      {
        "question": "How much is the security deposit?",
        "answer": "Security deposit: No security deposit ($0)."
      },
      {
        "question": "What does it cost to apply and move in?",
        "answer": "Application fee: $33 per applicant, non-refundable. Administrative fee: $44 per apartment, non-refundable."
      },
      {
        "question": "What are the pet fees?",
        "answer": "One-time pet fee: $66 per pet, non-refundable. Monthly pet rent: $7 per pet each month. Pet deposit: None ($0). Assistance animals (service animals and approved emotional support animals) are not pets, so pet fees, pet rent and pet deposits do not apply to them."
      }
    ]
  },
  "rentDisclosures": {
    "1": "Plus an $11 monthly utility fee."
  }
};
