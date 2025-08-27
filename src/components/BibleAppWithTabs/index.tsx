"use client"
import React, { useState } from 'react';
import { Box, Button, Text, VStack } from "@chakra-ui/react";
import Bible from "@/components/Bible";
import ParticleTextSlides from "@/components/WelcomeMessage";

interface BibleAppWithTabsProps {
  databases: string[];
}

const BibleAppWithTabs: React.FC<BibleAppWithTabsProps> = ({ databases }) => {
  const [activeTab, setActiveTab] = useState<"bible" | "welcome">("bible");

  const tabs = [
    { id: "bible" as const, label: "Bible Search", icon: "📖" },
    { id: "welcome" as const, label: "Presentations", icon: "✨" },
  ];

  return (
    <Box height="100vh" display="flex" flexDirection="column">
      {/* Navigation Header */}
      <Box
        bg="gray.900"
        borderBottom="1px solid"
        borderColor="gray.700"
        p={6}
        boxShadow="lg"
      >
        <VStack gap={6}>
          <Text
            fontSize="4xl"
            color="white"
            textAlign="center"
            fontWeight="bold"
            letterSpacing="wide"
          >
            📖 Hope in Christ International
          </Text>
          {/* <Text color="gray.400">Bible Presentation App</Text> */}
          <Text color="gray.400">
            A comprehensive Bible presentation application.
          </Text>

          {/* Tab Navigation */}
          <Box display="flex" gap={4} justifyContent="center">
            {tabs.map((tab) => (
              <Button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                variant={activeTab === tab.id ? "solid" : "outline"}
                colorScheme={activeTab === tab.id ? "blue" : "gray"}
                size="md"
                _hover={{
                  transform: "translateY(-2px)",
                  boxShadow: "lg",
                }}
                transition="all 0.2s"
                fontWeight="semibold"
                // px={8}
                // py={6}
                p={2}
                height="auto"
                borderRadius="xl"
                bg={activeTab === tab.id ? "blue.500" : "gray.800"}
                color={activeTab === tab.id ? "white" : "gray.300"}
                borderColor={activeTab === tab.id ? "blue.400" : "gray.600"}
                _active={{
                  transform: "translateY(0)",
                }}
              >
                <Box as="span" mr={2} fontSize="1.2em">
                  {tab.icon}
                </Box>
                {tab.label}
              </Button>
            ))}
          </Box>
        </VStack>
      </Box>

      {/* Content Area */}
      <Box flex={1} overflow="hidden" position="relative">
        {activeTab === "bible" && (
          <Box height="100%" overflow="auto">
            <Bible databases={databases} />
          </Box>
        )}

        {activeTab === "welcome" && (
          <Box height="100%" position="relative">
            <ParticleTextSlides />
          </Box>
        )}
      </Box>
    </Box>
  );
};

export default BibleAppWithTabs;
