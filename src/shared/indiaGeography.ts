export interface CityGeo {
  name: string;
  municipality: string;
  lat: number;
  lng: number;
}

export interface DistrictGeo {
  name: string;
  cities: CityGeo[];
}

export interface StateGeo {
  name: string;
  code: string;
  type: 'STATE' | 'UT';
  capital: string;
  lat: number;
  lng: number;
  districts: DistrictGeo[];
}

// Complete coverage of all 28 Indian States and 8 Union Territories
export const INDIA_GEOGRAPHY: StateGeo[] = [
  {
    name: 'Andhra Pradesh',
    code: 'AP',
    type: 'STATE',
    capital: 'Amaravati',
    lat: 16.5062,
    lng: 80.648,
    districts: [
      {
        name: 'NTR (Vijayawada)',
        cities: [
          { name: 'Vijayawada', municipality: 'Vijayawada Municipal Corporation', lat: 16.5062, lng: 80.648 },
          { name: 'Ibrahimpatnam', municipality: 'Ibrahimpatnam Municipality', lat: 16.5881, lng: 80.5285 },
        ],
      },
      {
        name: 'Visakhapatnam',
        cities: [
          { name: 'Visakhapatnam', municipality: 'Greater Visakhapatnam Municipal Corporation', lat: 17.6868, lng: 83.2185 },
        ],
      },
      {
        name: 'Tirupati',
        cities: [
          { name: 'Tirupati', municipality: 'Tirupati Municipal Corporation', lat: 13.6288, lng: 79.4192 },
        ],
      },
      {
        name: 'Guntur',
        cities: [
          { name: 'Guntur', municipality: 'Guntur Municipal Corporation', lat: 16.3067, lng: 80.4365 },
        ],
      },
    ],
  },
  {
    name: 'Arunachal Pradesh',
    code: 'AR',
    type: 'STATE',
    capital: 'Itanagar',
    lat: 27.0844,
    lng: 93.6053,
    districts: [
      {
        name: 'Papum Pare',
        cities: [
          { name: 'Itanagar', municipality: 'Itanagar Municipal Corporation', lat: 27.0844, lng: 93.6053 },
          { name: 'Naharlagun', municipality: 'Itanagar Municipal Corporation', lat: 27.1045, lng: 93.6952 },
        ],
      },
    ],
  },
  {
    name: 'Assam',
    code: 'AS',
    type: 'STATE',
    capital: 'Dispur',
    lat: 26.1445,
    lng: 91.7362,
    districts: [
      {
        name: 'Kamrup Metropolitan',
        cities: [
          { name: 'Guwahati', municipality: 'Guwahati Municipal Corporation', lat: 26.1445, lng: 91.7362 },
        ],
      },
      {
        name: 'Dibrugarh',
        cities: [
          { name: 'Dibrugarh', municipality: 'Dibrugarh Municipal Corporation', lat: 27.4728, lng: 94.912 },
        ],
      },
    ],
  },
  {
    name: 'Bihar',
    code: 'BR',
    type: 'STATE',
    capital: 'Patna',
    lat: 25.5941,
    lng: 85.1376,
    districts: [
      {
        name: 'Patna',
        cities: [
          { name: 'Patna', municipality: 'Patna Municipal Corporation', lat: 25.5941, lng: 85.1376 },
        ],
      },
      {
        name: 'Gaya',
        cities: [
          { name: 'Gaya', municipality: 'Gaya Municipal Corporation', lat: 24.7914, lng: 85.0002 },
        ],
      },
    ],
  },
  {
    name: 'Chhattisgarh',
    code: 'CG',
    type: 'STATE',
    capital: 'Raipur',
    lat: 21.2514,
    lng: 81.6296,
    districts: [
      {
        name: 'Raipur',
        cities: [
          { name: 'Raipur', municipality: 'Raipur Municipal Corporation', lat: 21.2514, lng: 81.6296 },
        ],
      },
      {
        name: 'Bilaspur',
        cities: [
          { name: 'Bilaspur', municipality: 'Bilaspur Municipal Corporation', lat: 22.0797, lng: 82.1391 },
        ],
      },
    ],
  },
  {
    name: 'Goa',
    code: 'GA',
    type: 'STATE',
    capital: 'Panaji',
    lat: 15.4909,
    lng: 73.8278,
    districts: [
      {
        name: 'North Goa',
        cities: [
          { name: 'Panaji', municipality: 'Corporation of the City of Panaji', lat: 15.4909, lng: 73.8278 },
        ],
      },
      {
        name: 'South Goa',
        cities: [
          { name: 'Margao', municipality: 'Margao Municipal Council', lat: 15.2832, lng: 73.9862 },
        ],
      },
    ],
  },
  {
    name: 'Gujarat',
    code: 'GJ',
    type: 'STATE',
    capital: 'Gandhinagar',
    lat: 23.0225,
    lng: 72.5714,
    districts: [
      {
        name: 'Ahmedabad',
        cities: [
          { name: 'Ahmedabad', municipality: 'Ahmedabad Municipal Corporation', lat: 23.0225, lng: 72.5714 },
        ],
      },
      {
        name: 'Surat',
        cities: [
          { name: 'Surat', municipality: 'Surat Municipal Corporation', lat: 21.1702, lng: 72.8311 },
        ],
      },
      {
        name: 'Vadodara',
        cities: [
          { name: 'Vadodara', municipality: 'Vadodara Municipal Corporation', lat: 22.3072, lng: 73.1812 },
        ],
      },
    ],
  },
  {
    name: 'Haryana',
    code: 'HR',
    type: 'STATE',
    capital: 'Chandigarh',
    lat: 28.4595,
    lng: 77.0266,
    districts: [
      {
        name: 'Gurugram',
        cities: [
          { name: 'Gurugram', municipality: 'Municipal Corporation of Gurugram', lat: 28.4595, lng: 77.0266 },
        ],
      },
      {
        name: 'Faridabad',
        cities: [
          { name: 'Faridabad', municipality: 'Municipal Corporation of Faridabad', lat: 28.4089, lng: 77.3178 },
        ],
      },
    ],
  },
  {
    name: 'Himachal Pradesh',
    code: 'HP',
    type: 'STATE',
    capital: 'Shimla',
    lat: 31.1048,
    lng: 77.1734,
    districts: [
      {
        name: 'Shimla',
        cities: [
          { name: 'Shimla', municipality: 'Municipal Corporation Shimla', lat: 31.1048, lng: 77.1734 },
        ],
      },
      {
        name: 'Kangra',
        cities: [
          { name: 'Dharamshala', municipality: 'Municipal Corporation Dharamshala', lat: 32.219, lng: 76.3234 },
        ],
      },
    ],
  },
  {
    name: 'Jharkhand',
    code: 'JH',
    type: 'STATE',
    capital: 'Ranchi',
    lat: 23.3441,
    lng: 85.3096,
    districts: [
      {
        name: 'Ranchi',
        cities: [
          { name: 'Ranchi', municipality: 'Ranchi Municipal Corporation', lat: 23.3441, lng: 85.3096 },
        ],
      },
      {
        name: 'East Singhbhum',
        cities: [
          { name: 'Jamshedpur', municipality: 'Jamshedpur Notified Area Committee', lat: 22.8046, lng: 86.2029 },
        ],
      },
    ],
  },
  {
    name: 'Karnataka',
    code: 'KA',
    type: 'STATE',
    capital: 'Bengaluru',
    lat: 12.9716,
    lng: 77.5946,
    districts: [
      {
        name: 'Bengaluru Urban',
        cities: [
          { name: 'Bengaluru', municipality: 'Bruhat Bengaluru Mahanagara Palike (BBMP)', lat: 12.9716, lng: 77.5946 },
        ],
      },
      {
        name: 'Mysuru',
        cities: [
          { name: 'Mysuru', municipality: 'Mysuru City Corporation', lat: 12.2958, lng: 76.6394 },
        ],
      },
      {
        name: 'Dakshina Kannada',
        cities: [
          { name: 'Mangaluru', municipality: 'Mangaluru City Corporation', lat: 12.9141, lng: 74.856 },
        ],
      },
    ],
  },
  {
    name: 'Kerala',
    code: 'KL',
    type: 'STATE',
    capital: 'Thiruvananthapuram',
    lat: 9.9312,
    lng: 76.2673,
    districts: [
      {
        name: 'Ernakulam',
        cities: [
          { name: 'Kochi', municipality: 'Kochi Municipal Corporation', lat: 9.9312, lng: 76.2673 },
        ],
      },
      {
        name: 'Thiruvananthapuram',
        cities: [
          { name: 'Thiruvananthapuram', municipality: 'Thiruvananthapuram Municipal Corporation', lat: 8.5241, lng: 76.9366 },
        ],
      },
    ],
  },
  {
    name: 'Madhya Pradesh',
    code: 'MP',
    type: 'STATE',
    capital: 'Bhopal',
    lat: 22.7196,
    lng: 75.8577,
    districts: [
      {
        name: 'Indore',
        cities: [
          { name: 'Indore', municipality: 'Indore Municipal Corporation', lat: 22.7196, lng: 75.8577 },
        ],
      },
      {
        name: 'Bhopal',
        cities: [
          { name: 'Bhopal', municipality: 'Bhopal Municipal Corporation', lat: 23.2599, lng: 77.4126 },
        ],
      },
    ],
  },
  {
    name: 'Maharashtra',
    code: 'MH',
    type: 'STATE',
    capital: 'Mumbai',
    lat: 19.076,
    lng: 72.8777,
    districts: [
      {
        name: 'Mumbai Suburban',
        cities: [
          { name: 'Mumbai', municipality: 'Brihanmumbai Municipal Corporation (BMC)', lat: 19.076, lng: 72.8777 },
        ],
      },
      {
        name: 'Pune',
        cities: [
          { name: 'Pune', municipality: 'Pune Municipal Corporation (PMC)', lat: 18.5204, lng: 73.8567 },
        ],
      },
      {
        name: 'Nagpur',
        cities: [
          { name: 'Nagpur', municipality: 'Nagpur Municipal Corporation', lat: 21.1458, lng: 79.0882 },
        ],
      },
    ],
  },
  {
    name: 'Manipur',
    code: 'MN',
    type: 'STATE',
    capital: 'Imphal',
    lat: 24.817,
    lng: 93.9368,
    districts: [
      {
        name: 'Imphal West',
        cities: [
          { name: 'Imphal', municipality: 'Imphal Municipal Corporation', lat: 24.817, lng: 93.9368 },
        ],
      },
    ],
  },
  {
    name: 'Meghalaya',
    code: 'ML',
    type: 'STATE',
    capital: 'Shillong',
    lat: 25.5788,
    lng: 91.8933,
    districts: [
      {
        name: 'East Khasi Hills',
        cities: [
          { name: 'Shillong', municipality: 'Shillong Municipal Board', lat: 25.5788, lng: 91.8933 },
        ],
      },
    ],
  },
  {
    name: 'Mizoram',
    code: 'MZ',
    type: 'STATE',
    capital: 'Aizawl',
    lat: 23.7271,
    lng: 92.7176,
    districts: [
      {
        name: 'Aizawl',
        cities: [
          { name: 'Aizawl', municipality: 'Aizawl Municipal Corporation', lat: 23.7271, lng: 92.7176 },
        ],
      },
    ],
  },
  {
    name: 'Nagaland',
    code: 'NL',
    type: 'STATE',
    capital: 'Kohima',
    lat: 25.6751,
    lng: 94.1086,
    districts: [
      {
        name: 'Kohima',
        cities: [
          { name: 'Kohima', municipality: 'Kohima Municipal Council', lat: 25.6751, lng: 94.1086 },
        ],
      },
      {
        name: 'Dimapur',
        cities: [
          { name: 'Dimapur', municipality: 'Dimapur Municipal Council', lat: 25.9091, lng: 93.7266 },
        ],
      },
    ],
  },
  {
    name: 'Odisha',
    code: 'OD',
    type: 'STATE',
    capital: 'Bhubaneswar',
    lat: 20.2961,
    lng: 85.8245,
    districts: [
      {
        name: 'Khordha',
        cities: [
          { name: 'Bhubaneswar', municipality: 'Bhubaneswar Municipal Corporation', lat: 20.2961, lng: 85.8245 },
        ],
      },
      {
        name: 'Cuttack',
        cities: [
          { name: 'Cuttack', municipality: 'Cuttack Municipal Corporation', lat: 20.4625, lng: 85.883 },
        ],
      },
    ],
  },
  {
    name: 'Punjab',
    code: 'PB',
    type: 'STATE',
    capital: 'Chandigarh',
    lat: 30.901,
    lng: 75.8573,
    districts: [
      {
        name: 'Ludhiana',
        cities: [
          { name: 'Ludhiana', municipality: 'Municipal Corporation Ludhiana', lat: 30.901, lng: 75.8573 },
        ],
      },
      {
        name: 'Amritsar',
        cities: [
          { name: 'Amritsar', municipality: 'Municipal Corporation Amritsar', lat: 31.634, lng: 74.8723 },
        ],
      },
    ],
  },
  {
    name: 'Rajasthan',
    code: 'RJ',
    type: 'STATE',
    capital: 'Jaipur',
    lat: 26.9124,
    lng: 75.7873,
    districts: [
      {
        name: 'Jaipur',
        cities: [
          { name: 'Jaipur', municipality: 'Jaipur Municipal Corporation Greater', lat: 26.9124, lng: 75.7873 },
        ],
      },
      {
        name: 'Udaipur',
        cities: [
          { name: 'Udaipur', municipality: 'Udaipur Municipal Corporation', lat: 24.5854, lng: 73.7125 },
        ],
      },
      {
        name: 'Jodhpur',
        cities: [
          { name: 'Jodhpur', municipality: 'Jodhpur Municipal Corporation', lat: 26.2389, lng: 73.0243 },
        ],
      },
    ],
  },
  {
    name: 'Sikkim',
    code: 'SK',
    type: 'STATE',
    capital: 'Gangtok',
    lat: 27.3389,
    lng: 88.6065,
    districts: [
      {
        name: 'Gangtok',
        cities: [
          { name: 'Gangtok', municipality: 'Gangtok Municipal Corporation', lat: 27.3389, lng: 88.6065 },
        ],
      },
    ],
  },
  {
    name: 'Tamil Nadu',
    code: 'TN',
    type: 'STATE',
    capital: 'Chennai',
    lat: 13.0827,
    lng: 80.2707,
    districts: [
      {
        name: 'Chennai',
        cities: [
          { name: 'Chennai', municipality: 'Greater Chennai Corporation', lat: 13.0827, lng: 80.2707 },
        ],
      },
      {
        name: 'Coimbatore',
        cities: [
          { name: 'Coimbatore', municipality: 'Coimbatore City Municipal Corporation', lat: 11.0168, lng: 76.9558 },
        ],
      },
      {
        name: 'Madurai',
        cities: [
          { name: 'Madurai', municipality: 'Madurai Corporation', lat: 9.9252, lng: 78.1198 },
        ],
      },
    ],
  },
  {
    name: 'Telangana',
    code: 'TG',
    type: 'STATE',
    capital: 'Hyderabad',
    lat: 17.385,
    lng: 78.4867,
    districts: [
      {
        name: 'Hyderabad',
        cities: [
          { name: 'Hyderabad', municipality: 'Greater Hyderabad Municipal Corporation (GHMC)', lat: 17.385, lng: 78.4867 },
        ],
      },
      {
        name: 'Warangal',
        cities: [
          { name: 'Warangal', municipality: 'Greater Warangal Municipal Corporation', lat: 17.9689, lng: 79.5941 },
        ],
      },
    ],
  },
  {
    name: 'Tripura',
    code: 'TR',
    type: 'STATE',
    capital: 'Agartala',
    lat: 23.8315,
    lng: 91.2868,
    districts: [
      {
        name: 'West Tripura',
        cities: [
          { name: 'Agartala', municipality: 'Agartala Municipal Corporation', lat: 23.8315, lng: 91.2868 },
        ],
      },
    ],
  },
  {
    name: 'Uttar Pradesh',
    code: 'UP',
    type: 'STATE',
    capital: 'Lucknow',
    lat: 26.8467,
    lng: 80.9462,
    districts: [
      {
        name: 'Lucknow',
        cities: [
          { name: 'Lucknow', municipality: 'Lucknow Municipal Corporation', lat: 26.8467, lng: 80.9462 },
        ],
      },
      {
        name: 'Gautam Buddha Nagar',
        cities: [
          { name: 'Noida', municipality: 'NOIDA Authority', lat: 28.5355, lng: 77.391 },
        ],
      },
      {
        name: 'Varanasi',
        cities: [
          { name: 'Varanasi', municipality: 'Varanasi Nagar Nigam', lat: 25.3176, lng: 82.9739 },
        ],
      },
    ],
  },
  {
    name: 'Uttarakhand',
    code: 'UK',
    type: 'STATE',
    capital: 'Dehradun',
    lat: 30.3165,
    lng: 78.0322,
    districts: [
      {
        name: 'Dehradun',
        cities: [
          { name: 'Dehradun', municipality: 'Dehradun Municipal Corporation', lat: 30.3165, lng: 78.0322 },
        ],
      },
    ],
  },
  {
    name: 'West Bengal',
    code: 'WB',
    type: 'STATE',
    capital: 'Kolkata',
    lat: 22.5726,
    lng: 88.3639,
    districts: [
      {
        name: 'Kolkata',
        cities: [
          { name: 'Kolkata', municipality: 'Kolkata Municipal Corporation', lat: 22.5726, lng: 88.3639 },
        ],
      },
      {
        name: 'Darjeeling',
        cities: [
          { name: 'Siliguri', municipality: 'Siliguri Municipal Corporation', lat: 26.7271, lng: 88.3953 },
        ],
      },
    ],
  },
  // 8 Union Territories
  {
    name: 'Andaman and Nicobar Islands',
    code: 'AN',
    type: 'UT',
    capital: 'Sri Vijaya Puram',
    lat: 11.6234,
    lng: 92.7265,
    districts: [
      {
        name: 'South Andaman',
        cities: [
          { name: 'Sri Vijaya Puram (Port Blair)', municipality: 'Port Blair Municipal Council', lat: 11.6234, lng: 92.7265 },
        ],
      },
    ],
  },
  {
    name: 'Chandigarh',
    code: 'CH',
    type: 'UT',
    capital: 'Chandigarh',
    lat: 30.7333,
    lng: 76.7794,
    districts: [
      {
        name: 'Chandigarh',
        cities: [
          { name: 'Chandigarh', municipality: 'Municipal Corporation Chandigarh', lat: 30.7333, lng: 76.7794 },
        ],
      },
    ],
  },
  {
    name: 'Dadra and Nagar Haveli and Daman and Diu',
    code: 'DN',
    type: 'UT',
    capital: 'Daman',
    lat: 20.3974,
    lng: 72.8328,
    districts: [
      {
        name: 'Daman',
        cities: [
          { name: 'Daman', municipality: 'Daman Municipal Council', lat: 20.3974, lng: 72.8328 },
        ],
      },
      {
        name: 'Dadra and Nagar Haveli',
        cities: [
          { name: 'Silvassa', municipality: 'Silvassa Municipal Council', lat: 20.2763, lng: 73.0083 },
        ],
      },
    ],
  },
  {
    name: 'Delhi (NCT)',
    code: 'DL',
    type: 'UT',
    capital: 'New Delhi',
    lat: 28.6139,
    lng: 77.209,
    districts: [
      {
        name: 'New Delhi',
        cities: [
          { name: 'New Delhi', municipality: 'New Delhi Municipal Council (NDMC)', lat: 28.6139, lng: 77.209 },
        ],
      },
      {
        name: 'South Delhi',
        cities: [
          { name: 'Saket / Hauz Khas', municipality: 'Municipal Corporation of Delhi (MCD)', lat: 28.5245, lng: 77.2066 },
        ],
      },
      {
        name: 'Central Delhi',
        cities: [
          { name: 'Connaught Place / Karol Bagh', municipality: 'Municipal Corporation of Delhi (MCD)', lat: 28.6328, lng: 77.2197 },
        ],
      },
    ],
  },
  {
    name: 'Jammu and Kashmir',
    code: 'JK',
    type: 'UT',
    capital: 'Srinagar',
    lat: 34.0837,
    lng: 74.7973,
    districts: [
      {
        name: 'Srinagar',
        cities: [
          { name: 'Srinagar', municipality: 'Srinagar Municipal Corporation', lat: 34.0837, lng: 74.7973 },
        ],
      },
      {
        name: 'Jammu',
        cities: [
          { name: 'Jammu', municipality: 'Jammu Municipal Corporation', lat: 32.7266, lng: 74.857 },
        ],
      },
    ],
  },
  {
    name: 'Ladakh',
    code: 'LA',
    type: 'UT',
    capital: 'Leh',
    lat: 34.1526,
    lng: 77.5771,
    districts: [
      {
        name: 'Leh',
        cities: [
          { name: 'Leh', municipality: 'Municipal Committee Leh', lat: 34.1526, lng: 77.5771 },
        ],
      },
    ],
  },
  {
    name: 'Lakshadweep',
    code: 'LD',
    type: 'UT',
    capital: 'Kavaratti',
    lat: 10.5593,
    lng: 72.6358,
    districts: [
      {
        name: 'Lakshadweep',
        cities: [
          { name: 'Kavaratti', municipality: 'Kavaratti Village Dweep Panchayat', lat: 10.5593, lng: 72.6358 },
        ],
      },
    ],
  },
  {
    name: 'Puducherry',
    code: 'PY',
    type: 'UT',
    capital: 'Puducherry',
    lat: 11.9416,
    lng: 79.8083,
    districts: [
      {
        name: 'Puducherry',
        cities: [
          { name: 'Puducherry', municipality: 'Puducherry Municipality', lat: 11.9416, lng: 79.8083 },
        ],
      },
    ],
  },
];

export const VIOLATION_CATEGORIES = [
  {
    code: 'NO_PARKING_ZONE',
    label: 'No Parking Zone',
    defaultFineInr: 500,
    legalSection: 'MV Act Sec 122 / 177',
    severityWeight: 2,
    contextDependent: true,
  },
  {
    code: 'FOOTPATH_PARKING',
    label: 'Footpath Parking',
    defaultFineInr: 1000,
    legalSection: 'MV Act Sec 122 / 177A',
    severityWeight: 4,
    contextDependent: false,
  },
  {
    code: 'DOUBLE_PARKING',
    label: 'Double Parking',
    defaultFineInr: 1000,
    legalSection: 'MV Act Sec 122 / 201',
    severityWeight: 4,
    contextDependent: false,
  },
  {
    code: 'BLOCKING_FIRE_EXIT',
    label: 'Blocking Fire Exit',
    defaultFineInr: 2000,
    legalSection: 'MV Act Sec 122 / 194E Emergency Access',
    severityWeight: 5,
    contextDependent: false,
  },
  {
    code: 'BLOCKING_DRIVEWAY',
    label: 'Blocking Driveway',
    defaultFineInr: 500,
    legalSection: 'MV Act Sec 122 / 177',
    severityWeight: 3,
    contextDependent: false,
  },
  {
    code: 'PARKING_ON_DIVIDER',
    label: 'Parking on Divider',
    defaultFineInr: 1000,
    legalSection: 'MV Act Sec 122 / 184',
    severityWeight: 4,
    contextDependent: false,
  },
  {
    code: 'WRONG_SIDE_PARKING',
    label: 'Wrong-Side Parking',
    defaultFineInr: 1000,
    legalSection: 'MV Act Sec 122 / 177',
    severityWeight: 3,
    contextDependent: false,
  },
  {
    code: 'NO_NUMBER_PLATE',
    label: 'No Number Plate',
    defaultFineInr: 2000,
    legalSection: 'CMVR Rule 50 / MV Act Sec 177',
    severityWeight: 5,
    contextDependent: false,
  },
  {
    code: 'FAKE_TAMPERED_PLATE',
    label: 'Fake/Tampered Plate',
    defaultFineInr: 5000,
    legalSection: 'CMVR Rule 50 / MV Act Sec 192',
    severityWeight: 5,
    contextDependent: false,
  },
  {
    code: 'COVERED_PLATE',
    label: 'Covered Plate',
    defaultFineInr: 1500,
    legalSection: 'CMVR Rule 50 / 51',
    severityWeight: 4,
    contextDependent: false,
  },
  {
    code: 'PARTIAL_PLATE',
    label: 'Partial Plate',
    defaultFineInr: 1000,
    legalSection: 'CMVR Rule 50 / 51',
    severityWeight: 3,
    contextDependent: false,
  },
] as const;

export type ViolationCode = (typeof VIOLATION_CATEGORIES)[number]['code'];

export function getViolationMeta(codeOrLabel: string) {
  const normalized = codeOrLabel.trim().toUpperCase().replace(/[\s/-]+/g, '_');
  return (
    VIOLATION_CATEGORIES.find(
      (v) => v.code === normalized || v.label.toLowerCase() === codeOrLabel.trim().toLowerCase()
    ) || VIOLATION_CATEGORIES[0]
  );
}

export function findNearestIndianCity(lat: number, lng: number): {
  state: string;
  district: string;
  city: string;
  municipality: string;
  distanceKm: number;
} {
  let best = {
    state: 'Delhi (NCT)',
    district: 'New Delhi',
    city: 'New Delhi',
    municipality: 'New Delhi Municipal Council (NDMC)',
    distanceKm: Number.POSITIVE_INFINITY,
  };

  for (const st of INDIA_GEOGRAPHY) {
    for (const dist of st.districts) {
      for (const ct of dist.cities) {
        const dLat = ((ct.lat - lat) * Math.PI) / 180;
        const dLng = ((ct.lng - lng) * Math.PI) / 180;
        const a =
          Math.sin(dLat / 2) ** 2 +
          Math.cos((lat * Math.PI) / 180) *
            Math.cos((ct.lat * Math.PI) / 180) *
            Math.sin(dLng / 2) ** 2;
        const distKm = 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        if (distKm < best.distanceKm) {
          best = {
            state: st.name,
            district: dist.name,
            city: ct.name,
            municipality: ct.municipality,
            distanceKm: Math.round(distKm * 10) / 10,
          };
        }
      }
    }
  }
  return best;
}
