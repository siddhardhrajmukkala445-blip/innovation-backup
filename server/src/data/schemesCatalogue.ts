import type { SchemeCatalogueItem } from '../types';

export const VERIFIED_SCHEMES_CATALOGUE: SchemeCatalogueItem[] = [
  {
    id: 'pm-kisan',
    code: 'PM-KISAN',
    schemeName: 'PM-KISAN (Pradhan Mantri Kisan Samman Nidhi)',
    category: 'Income Support',
    level: 'central',
    stateApplicability: 'All India (Central Sector Scheme)',
    description:
      'Direct income support scheme providing financial assistance to landholding farmer families across India to support agricultural inputs and household needs.',
    eligibilityCriteria: [
      'Landholding farmer families with cultivable landholding recorded in their names (subject to official exclusion criteria).',
      'Exclusions apply to institutional landholders, income tax payers, constitutional post holders, serving/retired government officers (except MTS), and pensioners receiving ₹10,000+ per month.',
      'Mandatory e-KYC verification via Aadhaar.',
    ],
    benefits: [
      '₹6,000 per year transferred directly into Aadhaar-linked bank accounts in three equal installments of ₹2,000 each.',
    ],
    requiredDocuments: [
      'Aadhaar Card (for mandatory e-KYC)',
      'Land ownership records (Khata / Khasra / RoR / Jamabandi)',
      'Aadhaar-linked active bank account passbook',
      'Active mobile number for OTP / DBT updates',
    ],
    applicationProcess: [
      'Visit the official PM-KISAN portal (pmkisan.gov.in) and select "New Farmer Registration", or apply via your local Common Service Centre (CSC) / State Agriculture Nodal Officer.',
      'Complete Aadhaar e-KYC and submit land record details for state/district verification.',
      'Track beneficiary status online using Aadhaar or registration number.',
    ],
    officialSourceUrl: 'https://pmkisan.gov.in/',
    lastVerifiedDate: '2026-12-09',
  },
  {
    id: 'pmfby',
    code: 'PMFBY',
    schemeName: 'PMFBY (Pradhan Mantri Fasal Bima Yojana)',
    category: 'Crop Insurance',
    level: 'central',
    stateApplicability: 'All India (Participating States & UTs — Notified Crops & Areas)',
    description:
      'Government-sponsored crop insurance scheme protecting farmers against yield loss caused by non-preventable natural risks from pre-sowing to post-harvest.',
    eligibilityCriteria: [
      'Farmers growing notified crops in notified areas during Kharif or Rabi seasons, including sharecroppers and tenant farmers.',
      'Available to both loanee (KCC/SAO borrowers) and non-loanee farmers on a voluntary opt-in/opt-out basis per scheme guidelines.',
    ],
    benefits: [
      'Capped farmer premium rates: maximum 2% for Kharif crops, 1.5% for Rabi crops, and 5% for commercial/horticultural crops (remaining actuarial premium subsidized by government).',
      'Covers prevented sowing, standing crop loss, localized calamities, and post-harvest losses (up to 14 days for cut-and-spread crops).',
    ],
    requiredDocuments: [
      'Identity proof (Aadhaar Card / Voter ID)',
      'Land ownership record or valid tenancy/sharecropping agreement',
      'Sowing certificate / crop sown declaration verified by local revenue or agriculture officer',
      'Bank account passbook linked with Aadhaar',
    ],
    applicationProcess: [
      'Apply online at pmfby.gov.in, through your bank/PACs, or via a nearby CSC before the seasonal cut-off date.',
      'Verify crop, area, and bank details on the enrollment receipt.',
      'Report localized crop loss within 72 hours via the Crop Insurance App, helpline, or insurance company/agriculture office.',
    ],
    officialSourceUrl: 'https://pmfby.gov.in/',
    lastVerifiedDate: '2026-12-09',
  },
  {
    id: 'kcc',
    code: 'KCC',
    schemeName: 'Kisan Credit Card (KCC) & Modified Interest Subvention Scheme',
    category: 'Credit',
    level: 'central',
    stateApplicability: 'All India (Scheduled Commercial Banks, RRBs & Cooperatives)',
    description:
      'Short-term institutional credit facility for crop cultivation, post-harvest expenses, and working capital for allied activities like dairy, fisheries, and animal husbandry.',
    eligibilityCriteria: [
      'Owner-cultivators, tenant farmers, oral lessees, and sharecroppers.',
      'Self-Help Groups (SHGs) or Joint Liability Groups (JLGs) of farmers.',
      'Farmers engaged in animal husbandry, dairy, and fisheries.',
    ],
    benefits: [
      'Timely revolving short-term crop credit with flexible withdrawal.',
      'Subsidized interest rate under the Interest Subvention Scheme (effective rate down to 4% per annum for prompt-repaying farmers on loans up to ₹3 lakh, subject to current RBI/MoAFW notifications).',
    ],
    requiredDocuments: [
      'Filled KCC application form (simplified form available for PM-KISAN beneficiaries)',
      'Identity & address proof (Aadhaar / Voter ID / PAN)',
      'Land holding record or proof of cultivation',
      'Passport-size photographs',
    ],
    applicationProcess: [
      'Apply at your nearest Rural Bank, Cooperative Bank, Commercial Bank branch, or via CSC / Kisan Rin Portal.',
      'Submit KYC and land/cultivation details for credit limit assessment.',
    ],
    officialSourceUrl: 'https://www.krishirinportal.in/',
    lastVerifiedDate: '2026-12-09',
  },
  {
    id: 'pmksy-pdmc',
    code: 'PMKSY-PDMC',
    schemeName: 'PMKSY — Per Drop More Crop (Micro-Irrigation)',
    category: 'Irrigation',
    level: 'central',
    stateApplicability: 'All India (Implemented via State Agriculture / Horticulture Departments)',
    description:
      'Promotes water-use efficiency at the farm level through micro-irrigation technologies such as drip and sprinkler irrigation systems.',
    eligibilityCriteria: [
      'Farmers owning cultivable agricultural land with an assured/accessible water source.',
      'Small and marginal farmers are prioritized under applicable state subsidy slabs.',
    ],
    benefits: [
      'Financial assistance / subsidy toward installation of approved drip and sprinkler irrigation systems (exact subsidy percentage varies by state and farmer category).',
    ],
    requiredDocuments: [
      'Aadhaar Card',
      'Land ownership records (RoR / Patta / Khata)',
      'Bank account passbook details',
      'Micro-irrigation layout quotation from an empanelled vendor',
    ],
    applicationProcess: [
      'Register on your state agriculture/horticulture micro-irrigation portal or contact your local Mandal/Block Agriculture Officer.',
      'Submit land, water source, and vendor quotation details for work order approval and post-installation verification.',
    ],
    officialSourceUrl: 'https://pmksy-dac.gov.in/',
    lastVerifiedDate: '2026-12-09',
  },
  {
    id: 'soil-health-card',
    code: 'SHC',
    schemeName: 'Soil Health Card (SHC) Scheme',
    category: 'Soil Health',
    level: 'central',
    stateApplicability: 'All India',
    description:
      'Provides farmers with a periodic Soil Health Card showing soil nutrient status (12 parameters) along with crop-wise balanced fertilizer recommendations.',
    eligibilityCriteria: [
      'All farmers owning or cultivating agricultural land across India.',
    ],
    benefits: [
      'Free periodic soil testing (every 2 years) assessing macro/micro nutrients, pH, and electrical conductivity.',
      'Crop-specific fertilizer and soil amendment guidance to prevent overuse of chemical fertilizers.',
    ],
    requiredDocuments: [
      'Farmer identity & land plot details registered via local Agriculture Department / Krishi Vigyan Kendra (KVK)',
    ],
    applicationProcess: [
      'Contact your local Village Agriculture Assistant / Block Agriculture Office or KVK for soil sample collection.',
      'View or download your Soil Health Card online at soilhealth.dac.gov.in once lab results are uploaded.',
    ],
    officialSourceUrl: 'https://soilhealth.dac.gov.in/',
    lastVerifiedDate: '2026-12-09',
  },
  {
    id: 'ap-annadata-sukhibhava',
    code: 'AP-ANNADATA',
    schemeName: 'Annadata Sukhibhava (Andhra Pradesh Farmer Investment Support)',
    category: 'Income Support',
    level: 'state',
    stateApplicability: 'Andhra Pradesh',
    description:
      'Flagship Government of Andhra Pradesh direct financial assistance scheme integrated with PM-KISAN to support farm input expenses for landholding, FRA, and eligible CCRC tenant farmers.',
    eligibilityCriteria: [
      'Permanent resident farmer families cultivating agricultural land in Andhra Pradesh.',
      'Includes small and marginal landholding farmers, Forest Rights Act (FRA) patta holders, and eligible tenant cultivators holding a valid Crop Cultivator Rights Card (CCRC).',
      'Only one member per eligible family; government exclusions apply for income tax payers and institutional landholders.',
    ],
    benefits: [
      'Total annual assistance of ₹20,000 per eligible farmer family in three installments: ₹14,000 state contribution under Annadata Sukhibhava combined with ₹6,000 central contribution under PM-KISAN.',
    ],
    requiredDocuments: [
      'Aadhaar Card with completed e-KYC',
      'Land records (Adangal / Pahani / 1B) or valid CCRC / ROFR document',
      'Aadhaar-seeded and NPCI-mapped active bank account passbook',
      'Active mobile number',
    ],
    applicationProcess: [
      'Visit your village Rythu Seva Kendra (RSK) / Grama Sachivalayam for registration and Aadhaar e-KYC verification.',
      'Check beneficiary status and installment payment history on annadathasukhibhava.ap.gov.in using your Aadhaar number.',
    ],
    officialSourceUrl: 'https://annadathasukhibhava.ap.gov.in/',
    lastVerifiedDate: '2026-12-17',
  },
  {
    id: 'ap-apmip',
    code: 'AP-APMIP',
    schemeName: 'APMIP — Andhra Pradesh Micro Irrigation Project',
    category: 'Irrigation',
    level: 'state',
    stateApplicability: 'Andhra Pradesh',
    description:
      'Andhra Pradesh Horticulture Department initiative implemented alongside PMKSY-PDMC providing state subsidies for drip and sprinkler micro-irrigation systems.',
    eligibilityCriteria: [
      'Farmers in Andhra Pradesh with cultivable agricultural or horticultural land and an assured water source.',
      'Eligible small, marginal, and medium farmers subject to ceiling limits notified under APMIP / GO guidelines.',
    ],
    benefits: [
      'Up to 90% subsidy for small and marginal farmers on drip irrigation (up to 5 acres) and 70% subsidy for holdings between 5 and 10 acres (subject to official APMIP slabs).',
      '55% subsidy slab notified for sprinkler irrigation units for small and marginal farmers.',
    ],
    requiredDocuments: [
      'Aadhaar Card',
      'Land ownership documents (Adangal / Pahani / 1B)',
      'Bank account passbook copy',
      'Empanelled Micro Irrigation company quotation & caste certificate (where applicable)',
    ],
    applicationProcess: [
      'Apply through your local village Rythu Seva Kendra (RSK) / Village Horticulture Assistant for biometric registration.',
      'Complete field feasibility verification via APMIP officials and empanelled MI vendors; track updates at horticulturedept.ap.gov.in.',
    ],
    officialSourceUrl: 'https://horticulturedept.ap.gov.in/',
    lastVerifiedDate: '2026-12-17',
  },
  {
    id: 'ap-ecrop',
    code: 'AP-ECROP',
    schemeName: 'AP e-Crop (e-Panta) Digital Crop Booking & Insurance Linkage',
    category: 'Crop Insurance',
    level: 'state',
    stateApplicability: 'Andhra Pradesh',
    description:
      'Official Government of Andhra Pradesh digital crop survey portal (Karshak) used to record standing crops with geo-tagging for free crop insurance, PMFBY claims, input subsidies, and MSP procurement.',
    eligibilityCriteria: [
      'All cultivating farmers and CCRC tenant cultivators growing seasonal crops in Andhra Pradesh.',
      'Crop sowing details must be recorded during the seasonal e-Crop survey window and verified via e-KYC.',
    ],
    benefits: [
      'Serves as verified official proof of cultivation for Andhra Pradesh crop insurance coverage, input subsidy, zero-interest crop loans, and MSP paddy/crop procurement.',
    ],
    requiredDocuments: [
      'Aadhaar Card (for e-KYC acknowledgement)',
      'Land survey / Khata details or CCRC card',
      'Registered mobile number',
    ],
    applicationProcess: [
      'Ensure your standing crop is inspected and geo-tagged by the Village Agriculture Assistant (VAA) at the Rythu Seva Kendra (RSK).',
      'Complete biometric/OTP e-KYC and verify your crop booking acknowledgement receipt on karshak.ap.gov.in.',
    ],
    officialSourceUrl: 'https://karshak.ap.gov.in/',
    lastVerifiedDate: '2026-12-17',
  },
  {
    id: 'ts-rythu-bharosa',
    code: 'TS-RYTHU-BHAROSA',
    schemeName: 'Telangana Rythu Bharosa (Agricultural Investment Support)',
    category: 'Income Support',
    level: 'state',
    stateApplicability: 'Telangana',
    description:
      'Government of Telangana crop investment assistance programme providing per-acre seasonal financial support to cultivable landholding farmers across Telangana.',
    eligibilityCriteria: [
      'Permanent resident farmers of Telangana with arable/cultivable agricultural land registered under state revenue records (Bhu Bharati / Dharani) or ROFR patta.',
      'Non-cultivable, real estate, and industrial land parcels are excluded per scheme rules.',
    ],
    benefits: [
      'Annual agricultural investment assistance of ₹12,000 per acre per year disbursed seasonally directly to farmer bank accounts.',
    ],
    requiredDocuments: [
      'Pattadar Passbook / Bhu Bharati land record or ROFR certificate',
      'Aadhaar Card',
      'Active bank account details and registered mobile number',
    ],
    applicationProcess: [
      'Contact your village Agriculture Extension Officer (AEO) or Mandal Agriculture Office (MAO) for land and cultivation record verification.',
      'Track beneficiary and installment status on rythubharosa.telangana.gov.in.',
    ],
    officialSourceUrl: 'https://rythubharosa.telangana.gov.in/',
    lastVerifiedDate: '2026-12-17',
  },
  {
    id: 'ts-rythu-bima',
    code: 'TS-RYTHU-BIMA',
    schemeName: 'Telangana Rythu Bima (Farmer Group Life Insurance Scheme)',
    category: 'Social Security & Insurance',
    level: 'state',
    stateApplicability: 'Telangana',
    description:
      'State-funded group term life insurance scheme implemented with LIC to provide financial security to bereaved families of enrolled Telangana farmers.',
    eligibilityCriteria: [
      'Landholding farmers in Telangana with Pattadar Passbook or ROFR Patta.',
      'Farmer age must be between 18 and 59 years at the time of policy enrolment/renewal.',
    ],
    benefits: [
      '₹5,00,000 insurance sum assured paid directly to the nominated family beneficiary in case of natural or accidental death of the enrolled farmer.',
      'Zero premium cost to farmers — the entire annual insurance premium is paid by the Government of Telangana.',
    ],
    requiredDocuments: [
      'Pattadar Passbook / ROFR document',
      'Aadhaar Card (for age verification)',
      'Nominee Aadhaar & bank account details',
    ],
    applicationProcess: [
      'Enrolment and nominee updates are processed through your village Agriculture Extension Officer (AEO) prior to annual policy renewal.',
      'Check policy and status details on rythubharosa.telangana.gov.in.',
    ],
    officialSourceUrl: 'https://rythubharosa.telangana.gov.in/',
    lastVerifiedDate: '2026-12-17',
  },
  {
    id: 'od-cm-kisan',
    code: 'OD-CM-KISAN',
    schemeName: 'CM-KISAN (Chief Minister’s Kisan Yojana, Odisha)',
    category: 'Income Support',
    level: 'state',
    stateApplicability: 'Odisha',
    description:
      'Department of Agriculture & Farmers’ Empowerment, Government of Odisha scheme extending income support to small/marginal farmers and livelihood assistance to landless agricultural households.',
    eligibilityCriteria: [
      'Permanent residents of Odisha belonging to small and marginal farmer families or Landless Agricultural Households (LAH).',
      'Excludes income tax payers, serving/retired government/PSU employees, and medium/large landholders per scheme rules.',
    ],
    benefits: [
      '₹4,000 per year for small and marginal farmers in two installments of ₹2,000 each (Akshaya Tritiya and Nuakhai cycles).',
      'Up to ₹12,500 livelihood grant support for eligible Landless Agricultural Households for allied activities.',
    ],
    requiredDocuments: [
      'Aadhaar Card (e-KYC mandatory)',
      'Krushak Odisha land record (RoR / Patta) for farmers, or MGNREGA job card for LAH',
      'Aadhaar-seeded bank passbook and Ration Card',
    ],
    applicationProcess: [
      'Map household/land details via Krushak Odisha and register online on cmkisan.odisha.gov.in.',
      'Check application verification status online using your Aadhaar or Token Number.',
    ],
    officialSourceUrl: 'https://cmkisan.odisha.gov.in/',
    lastVerifiedDate: '2026-12-17',
  },
  {
    id: 'mh-namo-shetkari',
    code: 'MH-NSMNY',
    schemeName: 'Namo Shetkari Mahasanman Nidhi Yojana (Maharashtra)',
    category: 'Income Support',
    level: 'state',
    stateApplicability: 'Maharashtra',
    description:
      'Government of Maharashtra income-support scheme providing additional annual DBT financial assistance on top of PM-KISAN for eligible farmer families in Maharashtra.',
    eligibilityCriteria: [
      'Farmer families residing in Maharashtra who are active, eligible beneficiaries under PM-KISAN with completed e-KYC and land seeding.',
    ],
    benefits: [
      'Additional ₹6,000 per year in three installments of ₹2,000 each from the Government of Maharashtra (combining with PM-KISAN ₹6,000 for ₹12,000 annual support).',
    ],
    requiredDocuments: [
      'Active PM-KISAN Registration & e-KYC status',
      'Aadhaar Card linked to NPCI-enabled bank account',
      'Maharashtra 7/12 land extract (synced under PM-KISAN)',
    ],
    applicationProcess: [
      'No separate registration is required for active Maharashtra PM-KISAN beneficiaries.',
      'Verify beneficiary status and installment credits on nsmny.mahait.org.',
    ],
    officialSourceUrl: 'https://nsmny.mahait.org/',
    lastVerifiedDate: '2026-12-17',
  },
];

export const AVAILABLE_SCHEME_STATES: string[] = Array.from(
  new Set(
    VERIFIED_SCHEMES_CATALOGUE.filter((s) => s.level === 'state').map(
      (s) => s.stateApplicability
    )
  )
);
