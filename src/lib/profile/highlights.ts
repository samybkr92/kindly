export interface StoryHighlight {
  id: string;
  title: string;
  coverUrl: string;
  stories: Array<{
    id: string;
    mediaUrl: string;
    mediaType: 'image' | 'video';
    createdAt: string;
  }>;
}

const PRESET_HIGHLIGHTS: Record<string, StoryHighlight[]> = {
  elena_vball: [
    {
      id: 'h-elena-1',
      title: 'Volleyball',
      coverUrl: 'https://images.unsplash.com/photo-1612872087720-bb876e2e67d1?w=300&fit=crop',
      stories: [
        { id: 'h-e-1', mediaUrl: 'https://images.unsplash.com/photo-1612872087720-bb876e2e67d1?w=720&fit=crop', mediaType: 'image', createdAt: new Date(Date.now() - 86400000 * 3).toISOString() },
        { id: 'h-e-2', mediaUrl: 'https://images.unsplash.com/photo-1574629810360-7efbbe195018?w=720&fit=crop', mediaType: 'image', createdAt: new Date(Date.now() - 86400000 * 2).toISOString() }
      ]
    },
    {
      id: 'h-elena-2',
      title: 'Marseille',
      coverUrl: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=300&fit=crop',
      stories: [
        { id: 'h-e-3', mediaUrl: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=720&fit=crop', mediaType: 'image', createdAt: new Date(Date.now() - 86400000 * 5).toISOString() }
      ]
    }
  ],
  alex_dev: [
    {
      id: 'h-alex-1',
      title: 'Rust Code',
      coverUrl: 'https://images.unsplash.com/photo-1555066931-4365d14bab8c?w=300&fit=crop',
      stories: [
        { id: 'h-a-1', mediaUrl: 'https://images.unsplash.com/photo-1555066931-4365d14bab8c?w=720&fit=crop', mediaType: 'image', createdAt: new Date(Date.now() - 86400000 * 4).toISOString() }
      ]
    },
    {
      id: 'h-alex-2',
      title: 'Desk Setups',
      coverUrl: 'https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?w=300&fit=crop',
      stories: [
        { id: 'h-a-2', mediaUrl: 'https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?w=720&fit=crop', mediaType: 'image', createdAt: new Date(Date.now() - 86400000 * 2).toISOString() },
        { id: 'h-a-3', mediaUrl: 'https://images.unsplash.com/photo-1587829741301-dc798b83add3?w=720&fit=crop', mediaType: 'image', createdAt: new Date(Date.now() - 86400000 * 1).toISOString() }
      ]
    }
  ],
  chef_nour: [
    {
      id: 'h-nour-1',
      title: 'Pasta Lab',
      coverUrl: 'https://images.unsplash.com/photo-1556910103-1c02745aae4d?w=300&fit=crop',
      stories: [
        { id: 'h-n-1', mediaUrl: 'https://images.unsplash.com/photo-1556910103-1c02745aae4d?w=720&fit=crop', mediaType: 'image', createdAt: new Date(Date.now() - 86400000 * 6).toISOString() }
      ]
    },
    {
      id: 'h-nour-2',
      title: 'Sourdough',
      coverUrl: 'https://images.unsplash.com/photo-1509440159596-0249088772ff?w=300&fit=crop',
      stories: [
        { id: 'h-n-2', mediaUrl: 'https://images.unsplash.com/photo-1509440159596-0249088772ff?w=720&fit=crop', mediaType: 'image', createdAt: new Date(Date.now() - 86400000 * 3).toISOString() }
      ]
    }
  ],
  sora_iot: [
    {
      id: 'h-sora-1',
      title: 'PCB Design',
      coverUrl: 'https://images.unsplash.com/photo-1518770660439-4636190af475?w=300&fit=crop',
      stories: [
        { id: 'h-s-1', mediaUrl: 'https://images.unsplash.com/photo-1518770660439-4636190af475?w=720&fit=crop', mediaType: 'image', createdAt: new Date(Date.now() - 86400000 * 2).toISOString() }
      ]
    },
    {
      id: 'h-sora-2',
      title: 'Robotics',
      coverUrl: 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?w=300&fit=crop',
      stories: [
        { id: 'h-s-2', mediaUrl: 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?w=720&fit=crop', mediaType: 'image', createdAt: new Date(Date.now() - 86400000 * 4).toISOString() }
      ]
    }
  ],
  rio_frames: [
    {
      id: 'h-rio-1',
      title: 'Portra 400',
      coverUrl: 'https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?w=300&fit=crop',
      stories: [
        { id: 'h-r-1', mediaUrl: 'https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?w=720&fit=crop', mediaType: 'image', createdAt: new Date(Date.now() - 86400000 * 5).toISOString() }
      ]
    },
    {
      id: 'h-rio-2',
      title: 'Tokyo Street',
      coverUrl: 'https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?w=300&fit=crop',
      stories: [
        { id: 'h-r-2', mediaUrl: 'https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?w=720&fit=crop', mediaType: 'image', createdAt: new Date(Date.now() - 86400000 * 3).toISOString() }
      ]
    }
  ],
  kai_gamer: [
    {
      id: 'h-kai-1',
      title: 'UE5 Shaders',
      coverUrl: 'https://images.unsplash.com/photo-1550745165-9bc0b252726f?w=300&fit=crop',
      stories: [
        { id: 'h-k-1', mediaUrl: 'https://images.unsplash.com/photo-1550745165-9bc0b252726f?w=720&fit=crop', mediaType: 'image', createdAt: new Date(Date.now() - 86400000 * 2).toISOString() }
      ]
    },
    {
      id: 'h-kai-2',
      title: 'Arcade Resto',
      coverUrl: 'https://images.unsplash.com/photo-1511512578047-dfb367046420?w=300&fit=crop',
      stories: [
        { id: 'h-k-2', mediaUrl: 'https://images.unsplash.com/photo-1511512578047-dfb367046420?w=720&fit=crop', mediaType: 'image', createdAt: new Date(Date.now() - 86400000 * 4).toISOString() }
      ]
    }
  ],
  marco_barista: [
    {
      id: 'h-marco-1',
      title: 'Coffee Lab',
      coverUrl: 'https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?w=300&fit=crop',
      stories: [
        { id: 'h-m-1', mediaUrl: 'https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?w=720&fit=crop', mediaType: 'image', createdAt: new Date(Date.now() - 86400000 * 3).toISOString() }
      ]
    },
    {
      id: 'h-marco-2',
      title: 'Espresso',
      coverUrl: 'https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?w=300&fit=crop',
      stories: [
        { id: 'h-m-2', mediaUrl: 'https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?w=720&fit=crop', mediaType: 'image', createdAt: new Date(Date.now() - 86400000 * 1).toISOString() }
      ]
    }
  ],
  maya_grooves: [
    {
      id: 'h-maya-1',
      title: 'Vinyl Finds',
      coverUrl: 'https://images.unsplash.com/photo-1539375665275-f9de415ef9ac?w=300&fit=crop',
      stories: [
        { id: 'h-my-1', mediaUrl: 'https://images.unsplash.com/photo-1539375665275-f9de415ef9ac?w=720&fit=crop', mediaType: 'image', createdAt: new Date(Date.now() - 86400000 * 4).toISOString() }
      ]
    },
    {
      id: 'h-maya-2',
      title: 'Eurorack',
      coverUrl: 'https://images.unsplash.com/photo-1598488035139-bdbb2231ce04?w=300&fit=crop',
      stories: [
        { id: 'h-my-2', mediaUrl: 'https://images.unsplash.com/photo-1598488035139-bdbb2231ce04?w=720&fit=crop', mediaType: 'image', createdAt: new Date(Date.now() - 86400000 * 2).toISOString() }
      ]
    }
  ],
  lucas_woodworks: [
    {
      id: 'h-lucas-1',
      title: 'Joinery',
      coverUrl: 'https://images.unsplash.com/photo-1538688525198-9b88f6f53126?w=300&fit=crop',
      stories: [
        { id: 'h-l-1', mediaUrl: 'https://images.unsplash.com/photo-1538688525198-9b88f6f53126?w=720&fit=crop', mediaType: 'image', createdAt: new Date(Date.now() - 86400000 * 5).toISOString() }
      ]
    },
    {
      id: 'h-lucas-2',
      title: 'Hardwax Oil',
      coverUrl: 'https://images.unsplash.com/photo-1541123437800-1bb1317badc2?w=300&fit=crop',
      stories: [
        { id: 'h-l-2', mediaUrl: 'https://images.unsplash.com/photo-1541123437800-1bb1317badc2?w=720&fit=crop', mediaType: 'image', createdAt: new Date(Date.now() - 86400000 * 2).toISOString() }
      ]
    }
  ],
  chloe_3d: [
    {
      id: 'h-chloe-1',
      title: 'Octane Glass',
      coverUrl: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=300&fit=crop',
      stories: [
        { id: 'h-c-1', mediaUrl: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=720&fit=crop', mediaType: 'image', createdAt: new Date(Date.now() - 86400000 * 3).toISOString() }
      ]
    },
    {
      id: 'h-chloe-2',
      title: 'WebGL Shaders',
      coverUrl: 'https://images.unsplash.com/photo-1634017839464-5c339ebe3cb4?w=300&fit=crop',
      stories: [
        { id: 'h-c-2', mediaUrl: 'https://images.unsplash.com/photo-1634017839464-5c339ebe3cb4?w=720&fit=crop', mediaType: 'image', createdAt: new Date(Date.now() - 86400000 * 1).toISOString() }
      ]
    }
  ]
};

export function getProfileHighlights(username: string, avatarUrl?: string | null): StoryHighlight[] {
  const usernameLower = username.toLowerCase();
  if (PRESET_HIGHLIGHTS[usernameLower]) {
    return PRESET_HIGHLIGHTS[usernameLower];
  }
  
  // Default highlights for real users
  const defaultCover = avatarUrl || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=300&fit=crop';
  return [
    {
      id: `h-def-${usernameLower}-1`,
      title: 'Highlights',
      coverUrl: defaultCover,
      stories: [
        { id: `hd-1`, mediaUrl: defaultCover, mediaType: 'image', createdAt: new Date(Date.now() - 86400000).toISOString() }
      ]
    },
    {
      id: `h-def-${usernameLower}-2`,
      title: 'Moments',
      coverUrl: 'https://images.unsplash.com/photo-1513364776144-60967b0f800f?w=300&fit=crop',
      stories: [
        { id: `hd-2`, mediaUrl: 'https://images.unsplash.com/photo-1513364776144-60967b0f800f?w=720&fit=crop', mediaType: 'image', createdAt: new Date(Date.now() - 86400000 * 3).toISOString() }
      ]
    }
  ];
}
