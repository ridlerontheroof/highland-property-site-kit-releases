/* generated; excluded from immutable kit digest */
import type { SiteFacts, VerifiedContent } from "./siteTypes";
export interface PublicConfig { kitVersion:string; property:{name:string;shortName:string;slug:string}; identity:{canonicalOrigin:string;domains:string[];legacyOrigins:string[]}; nap:{streetAddress:string;locality:string;region:string;postalCode:string;country:string;phone:string;phoneDisplay?:string;timezone:string;hours?:Array<{days:string[];opens:string;closes:string}>}; brand:any; leasing:any; seo:{defaultTitleSuffix:string;defaultDescription:string;ogSiteName:string;shareImage?:string}; analytics:{ga4MeasurementId:string;utmStorageKey:string} }
export const config:PublicConfig={
  "kitVersion": "kit-v2.5.0",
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
    "phoneDisplay": "(801) 555-0100",
    "timezone": "America/Denver",
    "hours": [
      {
        "days": [
          "Monday",
          "Tuesday",
          "Wednesday",
          "Thursday",
          "Friday"
        ],
        "opens": "09:00",
        "closes": "17:00"
      }
    ]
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
    "facts": {},
    "applyUrl": "https://example-database.appfolio.example/listings/rental_applications/new",
    "residentPortalUrl": "https://example-database.appfolio.example/connect/users/sign_in"
  },
  "seo": {
    "defaultTitleSuffix": "| Example Property",
    "defaultDescription": "Official information for Example Property.",
    "ogSiteName": "Example Property",
    "shareImage": "/images/example-share.png"
  },
  "analytics": {
    "ga4MeasurementId": "G-FXTRKT7Q2W",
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
      "accessibilityNote": "The bathroom door in this fictional plan is 32 inches wide.",
      "image": "/images/example-floor-plan.svg"
    }
  ],
  "facts": {
    "leasingEmail": "leasing@example.invalid",
    "totalHomes": 12,
    "accessibleFeatures": [
      "Fictional step-free front entrance",
      "Fictional elevator to every floor"
    ]
  },
  "travelFacts": [
    {
      "id": "fixture-station",
      "place": "Fixture Station",
      "mode": "walk",
      "minutes": 6,
      "distance": "0.3 mi",
      "source": "Fictional map",
      "measuredOn": "2026-12-01",
      "category": "transit"
    },
    {
      "id": "fixture-market",
      "place": "Fixture Market",
      "mode": "walk",
      "minutes": 9,
      "distance": "0.4 mi",
      "source": "Fictional map",
      "measuredOn": "2026-12-01",
      "category": "grocery"
    }
  ],
  "fees": {
    "confirmedOn": "2026-08-18",
    "pricingRule": "Fictional fixture rule: advertised rent is base rent and does not include the monthly charges below.",
    "monthly": [
      {
        "id": "utility-fee",
        "source": "Fictional fixture",
        "approvedBy": "Fictional owner",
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
        "source": "Fictional fixture",
        "approvedBy": "Fictional owner",
        "label": "Security deposit",
        "amounts": [
          {
            "amount": 0
          }
        ]
      },
      {
        "id": "application-fee",
        "source": "Fictional fixture",
        "approvedBy": "Fictional owner",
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
        "source": "Fictional fixture",
        "approvedBy": "Fictional owner",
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
        "source": "Fictional fixture",
        "approvedBy": "Fictional owner",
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
        "source": "Fictional fixture",
        "approvedBy": "Fictional owner",
        "label": "Storage",
        "text": "Not offered"
      }
    ],
    "insurance": {
      "items": [
        {
          "id": "renters-insurance",
          "source": "Fictional fixture",
          "approvedBy": "Fictional owner",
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
        "source": "Fictional fixture",
        "approvedBy": "Fictional owner",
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
        "source": "Fictional fixture",
        "approvedBy": "Fictional owner",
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
        "source": "Fictional fixture",
        "approvedBy": "Fictional owner",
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
      "content": "This fictional article validates article routing and prerendering.",
      "travelFacts": [
        "fixture-market"
      ],
      "faqs": [
        {
          "question": "Does this article answer a real question?",
          "answer": "No. It checks that an article can show questions."
        }
      ],
      "sources": [
        {
          "title": "Fictional source",
          "checkedOn": "2026-12-01"
        }
      ]
    }
  ],
  "blog": [
    {
      "slug": "fixture-update",
      "title": "Fixture property update",
      "excerpt": "Fictional release update.",
      "content": "This fictional post validates blog routing and prerendering.",
      "publishOn": "2026-08-18"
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
      "key": "home",
      "path": "/",
      "label": "Home",
      "kind": "page"
    },
    {
      "key": "availableUnits",
      "path": "/available-units",
      "label": "Available Apartments",
      "kind": "page"
    },
    {
      "key": "floorPlans",
      "path": "/floorplans",
      "label": "Floor Plans",
      "kind": "page"
    },
    {
      "key": "amenities",
      "path": "/amenities",
      "label": "Amenities",
      "kind": "page"
    },
    {
      "key": "neighborhood",
      "path": "/neighborhood",
      "label": "Neighborhood",
      "kind": "page"
    },
    {
      "key": "gallery",
      "path": "/photogallery",
      "label": "Photo Gallery",
      "kind": "page"
    },
    {
      "key": "fees",
      "path": "/fees",
      "label": "Fees and Costs",
      "kind": "page"
    },
    {
      "key": "petPolicy",
      "path": "/pet-policy",
      "label": "Pet Policy",
      "kind": "page"
    },
    {
      "key": "faqs",
      "path": "/faqs",
      "label": "FAQs",
      "kind": "page"
    },
    {
      "key": "contact",
      "path": "/contact-us",
      "label": "Contact",
      "kind": "page"
    },
    {
      "key": "scheduleTour",
      "path": "/scheduletour",
      "label": "Schedule a Tour",
      "kind": "page"
    },
    {
      "key": "residents",
      "path": "/tenant",
      "label": "Residents",
      "kind": "page"
    },
    {
      "key": "knowledge",
      "path": "/knowledge",
      "label": "Knowledge Center",
      "kind": "page"
    },
    {
      "key": "blog",
      "path": "/blog",
      "label": "Blog",
      "kind": "page"
    },
    {
      "key": "neighborhoodGuides",
      "path": "/neighborhood-guides",
      "label": "Neighborhood Guides",
      "kind": "page"
    },
    {
      "key": "privacy",
      "path": "/privacypolicy",
      "label": "Privacy Policy",
      "kind": "page"
    },
    {
      "key": "terms",
      "path": "/termsandconditions",
      "label": "Terms of Use",
      "kind": "page"
    },
    {
      "key": "accessibility",
      "path": "/accessibility",
      "label": "Accessibility",
      "kind": "page"
    },
    {
      "key": "sitemap",
      "path": "/sitemap",
      "label": "Sitemap",
      "kind": "page"
    },
    {
      "path": "/floorplans/fixture-one",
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
  "paths": {
    "home": "/",
    "availableUnits": "/available-units",
    "floorPlans": "/floorplans",
    "amenities": "/amenities",
    "neighborhood": "/neighborhood",
    "gallery": "/photogallery",
    "fees": "/fees",
    "petPolicy": "/pet-policy",
    "faqs": "/faqs",
    "contact": "/contact-us",
    "scheduleTour": "/scheduletour",
    "residents": "/tenant",
    "knowledge": "/knowledge",
    "blog": "/blog",
    "neighborhoodGuides": "/neighborhood-guides",
    "privacy": "/privacypolicy",
    "terms": "/termsandconditions",
    "accessibility": "/accessibility",
    "sitemap": "/sitemap"
  },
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
  "feesPending": [],
  "rentDisclosures": {
    "1": "Plus an $11 monthly utility fee."
  },
  "residents": {
    "portalUrl": "https://example-database.appfolio.example/connect/users/sign_in",
    "navLabel": "Resident Portal",
    "title": "Resident Portal: Rent and Maintenance",
    "description": "Example Property Apartments residents: open the resident portal to pay rent or send a maintenance request, or call (801) 555-0100.",
    "intro": "Pay rent and send maintenance requests in FolioSpace, our resident portal. It opens in a new tab with Highland Partners' sign-in page.",
    "buttonLabel": "Open the resident portal",
    "items": [
      {
        "title": "Pay rent",
        "text": "Sign in to the portal to pay online."
      },
      {
        "title": "Request maintenance",
        "text": "Sign in to the portal and send a request. For an emergency such as fire or a gas smell, leave the building and call 911 first."
      },
      {
        "title": "Can't sign in?",
        "text": "Use \"Forgot your password?\" on the sign-in page, or call (801) 555-0100."
      }
    ],
    "faq": {
      "question": "How do I pay rent or request maintenance at Example Property Apartments?",
      "answer": "Sign in to the resident portal to pay rent or send a maintenance request. You'll find the link on the Residents page. If you can't sign in, call (801) 555-0100."
    }
  },
  "redirects": {
    "/availability": "/available-units",
    "/units": "/available-units",
    "/floor-plans": "/floorplans",
    "/floor-plans/fixture-one": "/floorplans/fixture-one",
    "/plans": "/floorplans",
    "/plans/fixture-one": "/floorplans/fixture-one",
    "/location": "/neighborhood",
    "/gallery": "/photogallery",
    "/photo-gallery": "/photogallery",
    "/photos": "/photogallery",
    "/fee-disclosure": "/fees",
    "/pet-friendly": "/pet-policy",
    "/pets": "/pet-policy",
    "/faq": "/faqs",
    "/contact": "/contact-us",
    "/schedule-a-tour": "/scheduletour",
    "/residents": "/tenant",
    "/resident-portal": "/tenant",
    "/privacy-policy": "/privacypolicy",
    "/privacy": "/privacypolicy",
    "/terms": "/termsandconditions",
    "/terms-of-use": "/termsandconditions",
    "/terms-and-conditions": "/termsandconditions",
    "/accessibility-statement": "/accessibility",
    "/site-map": "/sitemap",
    "/old-home": "/"
  },
  "nav": [
    {
      "href": "/available-units",
      "label": "Availability"
    },
    {
      "href": "/floorplans",
      "label": "Floor Plans"
    },
    {
      "href": "/amenities",
      "label": "Amenities"
    },
    {
      "href": "/neighborhood",
      "label": "Neighborhood"
    },
    {
      "href": "/photogallery",
      "label": "Gallery"
    },
    {
      "href": "/fees",
      "label": "Fees"
    },
    {
      "href": "/pet-policy",
      "label": "Pets"
    },
    {
      "href": "/faqs",
      "label": "FAQs"
    },
    {
      "href": "/contact-us",
      "label": "Contact"
    }
  ],
  "faqs": [
    {
      "question": "How is this fixture used?",
      "answer": "Only to validate the property-neutral production kit."
    },
    {
      "question": "How do I pay rent or request maintenance at Example Property Apartments?",
      "answer": "Sign in to the resident portal to pay rent or send a maintenance request. You'll find the link on the Residents page. If you can't sign in, call (801) 555-0100."
    }
  ],
  "officeHours": "Monday to Friday, 9 AM to 5 PM",
  "hasTourUnit": true,
  "openingHours": [
    {
      "@type": "OpeningHoursSpecification",
      "dayOfWeek": [
        "Monday",
        "Tuesday",
        "Wednesday",
        "Thursday",
        "Friday"
      ],
      "opens": "09:00",
      "closes": "17:00"
    }
  ],
  "legal": {
    "approved": true,
    "effectiveDate": "2026-08-18",
    "pages": {
      "privacy": {
        "title": "Privacy Policy",
        "description": "How Example Property Apartments collects, uses and protects personal information, including SMS terms and messaging privacy.",
        "sections": [
          {
            "id": "about-this-policy",
            "heading": "About this policy",
            "body": [
              "This Privacy Policy of Highland Real Estate Partners LLC (\"Highland\") describes how we may collect and use personal information in connection with Example Property Apartments (www.example-property.invalid) and the rights you may have regarding your information. It adapts Highland's privacy policy for this property website, prospective residents, applicants, and residents. Highland's affiliate-program provisions do not apply to this website."
            ]
          },
          {
            "id": "personal-information-controller",
            "heading": "Personal information controller",
            "body": [
              "Highland Real Estate Partners LLC is the data controller for personal information provided to or gathered by Highland under this policy for Example Property Apartments, 100 Example Avenue, Example City, UT 84000. External service providers may have their own responsibilities and privacy notices, as described below."
            ]
          },
          {
            "id": "information-you-choose-to-provide",
            "heading": "Information you choose to provide",
            "body": [
              "This property-information site does not ask you to create an account. When you send a tour request or contact message, Highland stores what you submit so its leasing team can respond. If you follow a link to request a tour, apply, or use resident services, the information you submit is handled by Highland or the identified service provider for the purpose shown.",
              "When you send a request through this site, including a request to be told when apartments become available, we collect the information you enter, such as your name, email address and phone number, and use it to respond to you. We keep it in our leasing records for as long as we need it to respond and to meet our legal obligations, and we may add it to AppFolio, the property management software we use, to manage your inquiry.",
              "We use browser session storage to remember your initial visit source and campaign information during that session, even as you navigate between pages. We also add visit-source information to links to external services, and to the requests you send through this site's forms, so Highland and the destination can understand how you arrived."
            ]
          },
          {
            "id": "external-leasing-and-resident-services",
            "heading": "External leasing and resident services",
            "body": [
              "Example Property Apartments may link to Highland or AppFolio services. Review the privacy terms presented by an external service before submitting personal information. Those services may collect contact, application, payment, account, maintenance, or device information according to their own notices and the service you request."
            ]
          },
          {
            "id": "sharing-and-service-providers",
            "heading": "Sharing and service providers",
            "body": [
              "Ensuring your privacy is important to us. We do not share your personal information with third parties except as described in this policy. Highland may share personal information with service providers employed to perform property, leasing, communications, and website functions (AppFolio, Google Tag Manager). Those providers have access to personal information only as needed to perform their functions and must process it in accordance with this policy. We may also disclose personal information with your prior consent, to comply with law, protect rights or safety, or complete a transaction you request. Information you submit directly to an external service is also subject to that service's own privacy notice."
            ]
          },
          {
            "id": "analytics-and-browser-activity",
            "heading": "Analytics and browser activity",
            "body": [
              "We automatically collect information about pages viewed, website interactions, form submission outcomes, clicks to call the property, and links to external services. This includes page addresses and titles, prior on-site pages, visit sources, and campaign information. We use this information to understand website use and marketing effectiveness and improve leasing services. Measurement begins when public pages load, without asking for analytics consent on this site.",
              "Google Tag Manager enables measurement services configured by Highland. Google and those measurement providers may receive browser, device, page and interaction information and may use cookies or similar browser storage under their own privacy notices. The site's own measurement events are designed not to include names, email addresses, phone numbers you enter, messages, or the contents of any form."
            ]
          },
          {
            "id": "childrens-privacy",
            "heading": "Children's privacy",
            "body": [
              "This property website is not directed to children. Visitors under 18 should use its information-submission services only with a parent or guardian's supervision. This website privacy statement does not set housing eligibility or occupancy rules."
            ]
          },
          {
            "id": "your-rights-and-privacy-questions",
            "heading": "Your rights and privacy questions",
            "body": [
              "Highland understands that you have rights over your personal information and takes reasonable steps to allow you to access, correct, amend, delete, port, or limit its use where applicable. To exercise these rights, ask a privacy question, or make a complaint about how we process personal information, contact Example Property Apartments's leasing team at (801) 555-0100 or leasing@example.invalid. Highland's corporate privacy contact is also available in Highland's published privacy policy. We may require acceptable verification of your identity before providing access or acting on a request. For information submitted directly to an external service, you may also need to contact that provider using its privacy notice."
            ]
          },
          {
            "id": "sms-terms",
            "heading": "SMS Terms & Conditions",
            "body": [
              "1. Program description. By opting in to receive SMS messages from Example Property Apartments (\"we,\" \"us,\" \"our\"), you agree to receive text messages related to our services, including but not limited to appointment reminders, service updates, notifications, and customer support communications.",
              "2. Message frequency. Message frequency may vary depending on your interaction with our services. You may receive recurring messages.",
              "3. Message and data rates. Message and data rates may apply depending on your mobile carrier and plan.",
              "4. Opt-in consent. By providing your mobile number and opting in, you consent to receive SMS messages from Example Property Apartments. Consent is not a condition of purchase.",
              "5. Opt-out instructions. You can opt out at any time by replying STOP to any message. After you opt out, you will no longer receive SMS messages from us.",
              "6. Help instructions and customer support. For assistance, reply HELP to any message or contact us directly at leasing@example.invalid or (801) 555-0100.",
              "7. Privacy policy. Your privacy is important to us. Please review our Messaging Privacy Policy below for information on how we collect, use, and protect your data in connection with the Messaging Service."
            ]
          },
          {
            "id": "messaging-privacy-policy",
            "heading": "Messaging Privacy Policy",
            "body": [
              "This Messaging Privacy Policy explains how Example Property Apartments collects and uses information about you in relation to its text message program (the \"Messaging Service\"). We use SimpleVoIP to provide the Messaging Service to you. For the purposes of the Messaging Service, SimpleVoIP acts as our service provider and data processor of your information.",
              "Collection of information. We collect various information on our behalf from and about you, including information you directly provide when you use the Messaging Service. For example, we collect the phone number you provided when signing up for the Messaging Service. When you send messages via the Messaging Service, we will also collect your messaging history and any information included in those messages.",
              "Use of information. We use your information to deliver, analyze, maintain and support the Messaging Service. We may also use your information to enhance the Messaging Service features and customize and personalize your experiences on the Messaging Service.",
              "Sharing of information. We may share, transfer, or disclose your information, if you consent to us doing so, as well as in the following circumstances: Service Providers. We may share your information with third parties to help us provide the Messaging Service to you. Legal Requirement and Protection of SimpleVoIP and Others. We may disclose your information as we believe such disclosure is necessary or appropriate to: (i) comply with applicable law and legal processes; (ii) respond to requests from public and government authorities, including public and government authorities outside your country of residence; (iii) enforce a contract with us; (iv) protect our rights, privacy, safety, or property, and/or that of our affiliates, you or others; and (v) allow us to pursue available remedies or limit the damages that we may sustain.",
              "Protection of information. We take a variety of physical, technical, administrative, and organizational security measures based on the sensitivity of the information we collect to protect your information against accidental or unlawful destruction or accidental loss, alteration, unauthorized disclosure or access. Unfortunately, no online activity can be guaranteed to be 100% secure. While we strive to protect your information against unauthorized use or disclosure, we cannot ensure or warrant the security of any information you provide. We do not accept liability for unintentional disclosure.",
              "Do not share statement. Mobile information will not be shared, sold, rented, or disclosed to third parties, except as required by law or necessary to provide the requested services.",
              "Retention of information. We retain your information for as long as you participate in the Messaging Service or as needed to comply with applicable legal obligations. We will also retain and use your information as necessary to resolve disputes, protect us and our customers, and enforce our agreements.",
              "Choices and controls. Consent to receive automated text messages is not a condition of any purchase. Message and data rates may apply. Message frequency may vary. Reply STOP to unsubscribe. Reply HELP for help. You can opt-out of receiving further commercial text messages via the Messaging Service by responding to any of our text messages with any of the following replies: STOP, or OPTOUT. For additional opt-out information, please review our SMS Terms & Conditions.",
              "Customer care. If you are experiencing any problems with the Messaging Service, please email leasing@example.invalid.",
              "By signing up to receive text messages from us, you also agree to our main Privacy Policy above."
            ]
          },
          {
            "id": "policy-updates",
            "heading": "Policy updates",
            "body": [
              "We may update this policy from time to time to reflect changes to our privacy practices or for operational, legal, or regulatory reasons. Updates will be posted on this page."
            ]
          }
        ]
      },
      "terms": {
        "title": "Terms of Use",
        "description": "The terms for using the Example Property Apartments website, including fair housing, applications, and how to avoid rental scams.",
        "sections": [
          {
            "id": "about-these-terms",
            "heading": "About these terms",
            "body": [
              "These Terms of Use govern your use of www.example-property.invalid (the \"Website\"), the website for Example Property Apartments, 100 Example Avenue, Example City, UT 84000. The Website is operated by Highland Real Estate Partners LLC (\"Highland,\" \"we,\" \"us\" or \"our\"), which owns and manages Example Property Apartments. By using the Website, you agree to these Terms and to our Privacy Policy. If you don't agree, please don't use the Website."
            ]
          },
          {
            "id": "your-lease-and-the-law-come-first",
            "heading": "Your lease and the law come first",
            "body": [
              "These Terms cover only your use of this Website. They are not part of any lease, rental application or other rental agreement, and they don't change one. Nothing in these Terms limits or waives any right or remedy you have under applicable local, state or federal law. If anything in these Terms conflicts with your lease or with those laws, your lease and the law control. The disclaimer, limitation of liability and indemnity sections below do not apply to any claim arising out of a tenancy, a rental application, or a lease at Example Property Apartments."
            ]
          },
          {
            "id": "information-on-this-website",
            "heading": "Information on this Website",
            "body": [
              "We work to keep apartment information, prices, fees, availability, floor plans and photos accurate and current, but they can change without notice. Floor-plan sizes are approximate. Some photos may show a representative apartment rather than the exact one offered, and furnishings shown may not be included. Website listings are not an offer to rent and don't reserve an apartment. Your rent, fees and other terms are set only by a written lease you sign."
            ]
          },
          {
            "id": "fair-housing-and-accessibility",
            "heading": "Fair housing and accessibility",
            "body": [
              "Example Property Apartments is an equal housing opportunity community. We do not discriminate on the basis of race, color, religion, sex, disability, familial status, national origin, or any other characteristic protected by federal, Utah or Example City law. If you need a reasonable accommodation or modification to apply, tour or live here, or if any part of this Website is hard to use, contact us at (801) 555-0100 or leasing@example.invalid. Our Accessibility page explains how we work to make the Website usable for everyone."
            ]
          },
          {
            "id": "applications-and-screening",
            "heading": "Applications and screening",
            "body": [
              "Applications, payments and resident services are handled through AppFolio, a service provider we use. Information you submit there is also subject to AppFolio's terms and privacy notice.",
              "Before you pay an application fee, we will give you our written tenant selection criteria."
            ]
          },
          {
            "id": "tours-calls-and-text-messages",
            "heading": "Tours, calls and text messages",
            "body": [
              "If you ask us to contact you, we will use the contact details you give us to respond. Text messaging is optional and is covered by our SMS Terms & Conditions and Messaging Privacy Policy, which are part of our Privacy Policy. You can reply STOP to any text to opt out, or HELP for help."
            ]
          },
          {
            "id": "reviews-and-your-right-to-speak",
            "heading": "Reviews and your right to speak",
            "body": [
              "Nothing in these Terms or in any lease limits your right to post an honest review of Example Property Apartments or to contact the City, law enforcement, emergency services or any government agency."
            ]
          },
          {
            "id": "protect-yourself-from-rental-scams",
            "heading": "Protect yourself from rental scams",
            "body": [
              "We will never ask you to pay a deposit, rent or application fee by gift card, cryptocurrency, wire transfer to an individual, or payment app to a person you haven't met. Pay only through our resident portal or directly to our leasing office. If you see Example Property Apartments advertised at a price that seems too good to be true, call us at (801) 555-0100 before you send money."
            ]
          },
          {
            "id": "acceptable-use",
            "heading": "Acceptable use",
            "body": [
              "You may use the Website only for lawful purposes. You agree not to:"
            ],
            "bullets": [
              "use the Website in a way that breaks any law, or that discriminates against or harasses anyone;",
              "send us false information, or impersonate anyone else, including Highland or its staff;",
              "send spam or other unsolicited advertising through the Website's forms;",
              "try to get unauthorized access to the Website, its servers or any connected system, or introduce viruses or other harmful code;",
              "overload, disable or interfere with the Website, including through denial-of-service attacks; or",
              "copy the Website's content in bulk to republish or resell it commercially without our written permission."
            ],
            "afterBullets": [
              "Search engines and AI assistants may access the Website as allowed by our robots.txt file, and may use the Markdown versions and llms.txt files we publish for that purpose."
            ]
          },
          {
            "id": "content-and-trademarks",
            "heading": "Content and trademarks",
            "body": [
              "The Website's text, photos, floor plans, logos, design and other content belong to Highland or its licensors and are protected by copyright and trademark law. You may view, print and share pages for your own personal, non-commercial use, such as comparing apartments or sharing a listing with a roommate. Please don't remove copyright or other notices. Fonts, maps and other third-party materials belong to their owners."
            ]
          },
          {
            "id": "third-party-services-and-links",
            "heading": "Third-party services and links",
            "body": [
              "The Website links to and uses services we don't control, including AppFolio for applications and resident services and SimpleVoIP for calls and texts. Your use of those services is subject to their own terms and privacy notices."
            ]
          },
          {
            "id": "disclaimers",
            "heading": "Disclaimers",
            "body": [
              "Except as stated in these Terms and to the extent the law allows, the Website is provided \"as is\" and \"as available.\" We don't promise that it will always be available, error-free or free of viruses."
            ]
          },
          {
            "id": "limitation-of-liability",
            "heading": "Limitation of liability",
            "body": [
              "To the extent the law allows, Highland and its affiliates are not liable for indirect, incidental or consequential damages arising from your use of the Website. This section does not limit any liability that cannot be limited under law, and, as stated above, it does not apply to any claim arising out of a tenancy, rental application or lease."
            ]
          },
          {
            "id": "indemnity",
            "heading": "Indemnity",
            "body": [
              "If you misuse the Website or break these Terms, and a third party brings a claim against Highland because of it, you agree to cover Highland's reasonable costs of that claim, to the extent the law allows. This section does not apply to any claim arising out of a tenancy, rental application or lease."
            ]
          },
          {
            "id": "governing-law",
            "heading": "Governing law",
            "body": [
              "These Terms are governed by Utah law. Any dispute about the Website will be decided by the state or federal courts for Example County, Utah, unless the law gives you the right to bring it elsewhere. Nothing in these Terms waives your right to a jury trial or requires arbitration."
            ]
          },
          {
            "id": "changes-to-these-terms",
            "heading": "Changes to these terms",
            "body": [
              "We may update these Terms from time to time. Changes take effect when we post them here with a new date, and they apply only to use of the Website after that date. If you keep using the Website after a change, you accept the updated Terms."
            ]
          },
          {
            "id": "other-terms",
            "heading": "Other terms",
            "body": [
              "If any part of these Terms can't be enforced, the rest stays in effect. If we don't enforce a provision right away, we can still enforce it later. These Terms and our Privacy Policy are the full agreement about your use of the Website; your lease governs your tenancy."
            ]
          },
          {
            "id": "contact-us",
            "heading": "Contact us",
            "body": [
              "Questions about these Terms? Contact the leasing team for Example Property Apartments at (801) 555-0100 or leasing@example.invalid (Monday to Friday, 9 AM to 5 PM), or write to us at 100 Example Avenue, Example City, UT 84000."
            ]
          }
        ]
      },
      "accessibility": {
        "title": "Accessibility Statement",
        "description": "How Example Property Apartments works to make this website and the community accessible, and how to ask for help.",
        "sections": [
          {
            "id": "website",
            "heading": "Website accessibility",
            "body": [
              "Example Property Apartments and Highland Partners work to provide property information and leasing pathways that are usable by people with a wide range of abilities and assistive technologies. If you encounter a barrier, tell Highland which page or feature you were using and the type of assistance you need. Highland will make reasonable efforts to provide the information or service through an accessible alternative."
            ]
          },
          {
            "id": "building",
            "heading": "Building accessibility",
            "body": [
              "The features confirmed at Example Property Apartments are:"
            ],
            "bullets": [
              "Fictional step-free front entrance",
              "Fictional elevator to every floor"
            ],
            "afterBullets": [
              "Features can differ from home to home. Ask the leasing office to confirm what you need before you apply."
            ]
          },
          {
            "id": "request-support",
            "heading": "Request support",
            "body": [
              "Residents and applicants may request a reasonable accommodation or modification by contacting Highland. Highland reviews requests in accordance with applicable fair-housing laws.",
              "Contact the leasing team for Example Property Apartments at (801) 555-0100 or leasing@example.invalid (Monday to Friday, 9 AM to 5 PM).",
              "When reporting a website issue, include the page address, a brief description of the problem, and the browser or assistive technology you were using when possible. Do not send sensitive personal or medical information through ordinary email.",
              "Contact Highland for current information about accessibility features available in a specific apartment or common area."
            ]
          }
        ]
      }
    }
  },
  "footer": {
    "theme": "dark",
    "ownership": "Highland Partners is proud to own and manage this community.",
    "year": "2026",
    "copyright": "© 2026 Highland Real Estate Partners LLC. All rights reserved.",
    "legalLinks": [
      {
        "href": "/privacypolicy",
        "label": "Privacy Policy"
      },
      {
        "href": "/accessibility",
        "label": "Accessibility"
      },
      {
        "href": "/termsandconditions",
        "label": "Terms"
      },
      {
        "href": "/fees",
        "label": "Fee Disclosure"
      },
      {
        "href": "/termsandconditions#protect-yourself-from-rental-scams",
        "label": "Rental Scams"
      }
    ]
  },
  "travel": {
    "facts": [
      {
        "id": "fixture-station",
        "place": "Fixture Station",
        "mode": "walk",
        "minutes": 6,
        "distance": "0.3 mi",
        "source": "Fictional map",
        "measuredOn": "2026-12-01",
        "category": "transit",
        "time": "6 min walk (0.3 mi)"
      },
      {
        "id": "fixture-market",
        "place": "Fixture Market",
        "mode": "walk",
        "minutes": 9,
        "distance": "0.4 mi",
        "source": "Fictional map",
        "measuredOn": "2026-12-01",
        "category": "grocery",
        "time": "9 min walk (0.4 mi)"
      }
    ],
    "transit": [
      {
        "id": "fixture-station",
        "place": "Fixture Station",
        "mode": "walk",
        "minutes": 6,
        "distance": "0.3 mi",
        "source": "Fictional map",
        "measuredOn": "2026-12-01",
        "category": "transit",
        "time": "6 min walk (0.3 mi)"
      }
    ],
    "nearby": [
      {
        "id": "fixture-market",
        "place": "Fixture Market",
        "mode": "walk",
        "minutes": 9,
        "distance": "0.4 mi",
        "source": "Fictional map",
        "measuredOn": "2026-12-01",
        "category": "grocery",
        "time": "9 min walk (0.4 mi)"
      }
    ]
  },
  "reviews": null,
  "applyUrl": "https://example-database.appfolio.example/listings/rental_applications/new",
  "screeningNotice": null,
  "motion": {
    "curtain": false,
    "magneticCta": false,
    "menuFromButton": false,
    "skeletons": false,
    "buttonProgress": false
  },
  "showMap": false,
  "preview": false
};
