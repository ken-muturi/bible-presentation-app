"use client"
import React, { useState, useCallback, useRef, useEffect} from 'react';
import {
  Box,
  Input,
  InputGroup,
  Button,
  VStack,
  HStack,
  Text,
  Card,
  Heading,
  Badge,
  Spinner,
  Alert,
  AlertTitle,
  AlertDescription,
  IconButton,
  Flex,
  Switch,
} from "@chakra-ui/react";
import { SearchIcon, CopyIcon, ExternalLinkIcon } from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toaster } from "../ui/toaster";
import { useColorModeValue } from "../ui/color-mode";
import { searchVerses } from "@/services/Bible";
import { parseScriptureMarkup } from "@/utils/util";
import { displayManager } from "@/utils/window-manager";
import { createVerseHTML } from "@/utils/HTMLContentBuilders";

interface BibleVerse {
  id: number;
  Book: string;
  Chapter: number;
  Verse: number;
  Scripture: string;
  bookName: string;
}

interface SearchResult {
  verses: BibleVerse[];
  totalCount: number;
}

const BibleSearchComponent = ({ databases }: { databases: string[] }) => {
  const [translation, setTranslation] = useState("amp");
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [selectedScreen, setSelectedScreen] = useState(2);
  const [availableScreens, setAvailableScreens] = useState(2);
  const [isDisplayOpen, setIsDisplayOpen] = useState(false);
  const [currentDisplayedVerse, setCurrentDisplayedVerse] =
    useState<BibleVerse | null>(null);

  // Color mode values
  const cardBg = useColorModeValue("white", "gray.800");
  const borderColor = useColorModeValue("gray.200", "gray.600");
  const textColor = useColorModeValue("gray.600", "gray.300");

  // Debounce search query
  const debounceTimeout = useRef<NodeJS.Timeout>(null);

  const handleSearchChange = useCallback((value: string) => {
    setSearchQuery(value);

    if (debounceTimeout.current) {
      clearTimeout(debounceTimeout.current);
    }

    debounceTimeout.current = setTimeout(() => {
      setDebouncedQuery(value.trim());
    }, 500);
  }, []);

  // TanStack Query for searching Bible verses
  const {
    data: searchResults,
    isLoading,
    error,
    isFetching,
  } = useQuery({
    queryKey: ["bible-search", { translation, debouncedQuery }],
    queryFn: async () => {
      if (!debouncedQuery) return { verses: [], totalCount: 0 } as SearchResult;
      return (await searchVerses(
        translation,
        debouncedQuery
      )) as unknown as SearchResult;
    },
    enabled: debouncedQuery.length >= 3, // Only search if query is at least 3 characters
  });

  const queryClient = useQueryClient();

  const refetchQueries = useCallback(async () => {
    return await queryClient.refetchQueries({
      queryKey: ["bible-search", { translation, debouncedQuery }],
    });
  }, [queryClient, debouncedQuery, translation]);

  useEffect(() => {
    if (translation) {
      refetchQueries();
    }
  }, [debouncedQuery, translation, refetchQueries]);

  // Get available screens on mount
  useEffect(() => {
    const getScreens = async () => {
      try {
        const screens = await displayManager.getAvailableScreens();
        setAvailableScreens(screens);
      } catch (error) {
        console.error("Failed to get available screens:", error);
      }
    };
    getScreens();
  }, []);

  const handleCopyVerse = async (verse: BibleVerse) => {
    const verseText = `${verse.bookName} ${verse.Chapter}:${verse.Verse} - ${verse.Scripture}`;
    try {
      await navigator.clipboard.writeText(verseText);
      toaster.create({
        title: "Verse copied!",
        description: "The verse has been copied to your clipboard.",
        type: "success",
        duration: 2000,
        closable: true,
      });
    } catch (err) {
      console.log(err);
      toaster.create({
        title: "Copy failed",
        description: "Could not copy verse to clipboard.",
        type: "error",
        duration: 2000,
        closable: true,
      });
    }
  };

  const handleDisplayVerse = async (verse: BibleVerse) => {
    try {
      // await windowManager.openVerseOnScreen(
      //   { verse, translation },
      //   selectedScreen
      // );
      const verseHTML = createVerseHTML(verse, translation);
      await displayManager.openDisplay(verseHTML, 2, "Bible Verse");

      setCurrentDisplayedVerse(verse);
      setIsDisplayOpen(true);

      toaster.create({
        description: `Now displaying on screen ${selectedScreen}.`,
        type: "success",
        duration: 3000,
        closable: true,
      });
    } catch (err) {
      console.error("Failed to display verse:", err);
      toaster.create({
        description: "Could not display verse on secondary screen.",
        type: "error",
        duration: 2000,
        closable: true,
      });
    }
  };

  const handleToggleDisplay = async () => {
    try {
      const isOpen = await displayManager.toggleDisplay(selectedScreen);
      setIsDisplayOpen(isOpen);

      if (isOpen) {
        setCurrentDisplayedVerse(null); // Clear current verse when showing particles
        toaster.create({
          description: `Display opened on screen ${selectedScreen} with particle animation.`,
          type: "success",
          duration: 3000,
          closable: true,
        });
      } else {
        setCurrentDisplayedVerse(null);
        toaster.create({
          description: `Display closed on screen ${selectedScreen}.`,
          type: "info",
          duration: 3000,
          closable: true,
        });
      }
    } catch (err) {
      console.error("Failed to toggle display:", err);
      toaster.create({
        description: "Could not toggle verse display.",
        type: "error",
        duration: 2000,
        closable: true,
      });
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim().length >= 3) {
      setDebouncedQuery(searchQuery.trim());
    }
  };

  return (
    <Flex gap={4} p={6} w="full" minH="100vh">
      <Box w="120px" flexShrink={0}>
        <Box
          position="sticky"
          top={10}
          p={2}
          bg={useColorModeValue("white", "gray.800")}
          borderRadius="md"
          boxShadow="sm"
          border="1px solid"
          borderColor={useColorModeValue("gray.200", "gray.600")}
        >
          <VStack gap={2} align="stretch">
            {databases.map((db) => (
              <Box
                cursor="pointer"
                onClick={() => setTranslation(db)}
                key={db}
                px={3}
                py={2}
                bg={db === translation ? "green.300" : "gray.200"}
                borderRadius="md"
                textAlign="center"
                fontSize="xs"
                fontWeight="medium"
                _hover={{
                  bg: db === translation ? "green.400" : "gray.300",
                }}
                transition="all 0.2s"
              >
                {db.toUpperCase()}
              </Box>
            ))}
          </VStack>
        </Box>
      </Box>
      <VStack flex={1} gap={6} align="left">
        {/* Header */}
        <Box textAlign="center">
          <Heading size="lg" mb={2}>
            Bible Verse Search
          </Heading>
          <Text color={textColor}>
            Search for Bible verses by keywords, phrases, or references
          </Text>
        </Box>

        {/* Search Input */}
        <form onSubmit={handleSearchSubmit}>
          <VStack gap={3}>
            <HStack gap={2}>
              <InputGroup flex="1" startElement={<SearchIcon />}>
                <Input
                  placeholder="Search for verses... (e.g., 'love', 'John 3:16', 'peace hope')"
                  value={searchQuery}
                  onChange={(e) => handleSearchChange(e.target.value)}
                  size="lg"
                  borderColor={borderColor}
                  _focus={{
                    borderColor: "blue.400",
                    boxShadow: "0 0 0 1px #3182ce",
                  }}
                />
              </InputGroup>
              <Button
                type="submit"
                colorScheme="blue"
                size="lg"
                px={8}
                disabled={searchQuery.length < 3}
              >
                Search
              </Button>
            </HStack>

            {/* Screen Selector */}
            <HStack gap={2} alignSelf="flex-end">
              <Text fontSize="sm" color={textColor}>
                Display on screen:
              </Text>
              <Box>
                <select
                  value={selectedScreen}
                  onChange={(e) => setSelectedScreen(Number(e.target.value))}
                  style={{
                    padding: "4px 8px",
                    borderRadius: "4px",
                    border: `1px solid ${borderColor}`,
                    fontSize: "14px",
                  }}
                >
                  {Array.from(
                    { length: availableScreens },
                    (_, i) => i + 1
                  ).map((num) => (
                    <option key={num} value={num}>
                      Screen {num}
                    </option>
                  ))}
                </select>
              </Box>
            </HStack>

            {/* Display Toggle */}
            <HStack gap={2} alignSelf="flex-end" mt={2}>
              <Button
                onClick={handleToggleDisplay}
                colorScheme={isDisplayOpen ? "red" : "green"}
                size="sm"
                variant="outline"
                px={6}
              >
                {isDisplayOpen ? "Close Display" : "Open Display"}
              </Button>
              <Text fontSize="xs" color={textColor} maxW="200px">
                {isDisplayOpen
                  ? currentDisplayedVerse
                    ? `Showing: ${currentDisplayedVerse.bookName} ${currentDisplayedVerse.Chapter}:${currentDisplayedVerse.Verse}`
                    : "Ready for verse display"
                  : "Display is closed"}
              </Text>
            </HStack>
          </VStack>
        </form>

        {/* Loading State */}
        {(isLoading || isFetching) && (
          <Flex justify="center" align="center" py={8}>
            <Spinner size="xl" color="blue.500" />
            <Text ml={4} fontSize="lg">
              Searching Bible verses...
            </Text>
          </Flex>
        )}

        {/* Error State */}
        {error && (
          <Alert.Root>
            <Alert.Indicator />
            <Alert.Content>
              <AlertTitle>Search Error</AlertTitle>
              <AlertDescription>
                {error instanceof Error
                  ? error.message
                  : "An error occurred while searching."}
              </AlertDescription>
            </Alert.Content>
          </Alert.Root>
        )}

        {/* Search Results */}
        {searchResults && !isLoading && (
          <Box>
            {/* Results Header */}
            <Flex justify="space-between" align="center" mb={4}>
              <Text fontSize="lg" fontWeight="semibold">
                Search Results
              </Text>
              <Badge colorScheme="blue" variant="subtle" px={3} py={1}>
                {searchResults.totalCount} verse
                {searchResults.totalCount !== 1 ? "s" : ""} found
              </Badge>
            </Flex>

            {/* Results List */}
            {searchResults.verses.length > 0 ? (
              <VStack gap={4} align="left">
                {searchResults.verses.map((verse, index) => (
                  <Box
                    key={index}
                    bg={cardBg}
                    p={2}
                    borderRadius="md"
                    borderColor={borderColor}
                    borderWidth="1px"
                    _hover={{
                      borderColor: "blue.300",
                      transform: "translateY(-1px)",
                      shadow: "md",
                    }}
                    transition="all 0.2s"
                  >
                    <HStack justify="space-between" align="flex-start">
                      <Box
                        flex="1"
                        cursor="pointer"
                        onClick={() => handleDisplayVerse(verse)}
                        _hover={{
                          opacity: 0.8,
                        }}
                        transition="opacity 0.2s"
                      >
                        <HStack mb={2}>
                          <Badge colorScheme="purple" variant="outline">
                            {translation.toUpperCase()} {verse.bookName}{" "}
                            {verse.Chapter}:{verse.Verse}
                          </Badge>
                        </HStack>
                        <Text fontSize="md" lineHeight="1.6">
                          <span
                            dangerouslySetInnerHTML={{
                              __html: parseScriptureMarkup(verse.Scripture),
                            }}
                            style={{
                              color: "inherit",
                            }}
                          />
                        </Text>
                      </Box>
                      <VStack gap={1}>
                        <IconButton
                          aria-label="Display verse on secondary screen"
                          size="xs"
                          variant="ghost"
                          colorScheme="blue"
                          onClick={() => handleDisplayVerse(verse)}
                          _hover={{ bg: "blue.100" }}
                        >
                          <ExternalLinkIcon />
                        </IconButton>
                        <IconButton
                          aria-label="Copy verse"
                          size="xs"
                          variant="ghost"
                          colorScheme="gray"
                          onClick={() => handleCopyVerse(verse)}
                          _hover={{ bg: "gray.100" }}
                        >
                          <CopyIcon />
                        </IconButton>
                      </VStack>
                    </HStack>
                  </Box>
                ))}
              </VStack>
            ) : (
              <Alert.Root status="info" borderRadius="md">
                <Alert.Indicator />
                <Box>
                  <AlertTitle>No verses found</AlertTitle>
                  <AlertDescription>
                    Try searching with different keywords or check your
                    spelling.
                  </AlertDescription>
                </Box>
              </Alert.Root>
            )}
          </Box>
        )}

        {/* Search Tips */}
        {!debouncedQuery && (
          <Card.Root bg="blue.300" borderColor="blue.200">
            <Card.Body>
              <Text fontWeight="semibold" mb={2} color="blue.700">
                Search & Display Tips:
              </Text>
              <VStack align="start" gap={1} fontSize="sm" color="blue.600">
                <Text>
                  • Use keywords to find verses containing specific words
                </Text>
                <Text>
                  • Search by reference (e.g., &quot;John 3:16&quot; or
                  &quot;Psalm 23&quot;)
                </Text>
                <Text>• Use multiple words to narrow your search</Text>
                <Text>• Minimum 3 characters required for search</Text>
                <Text fontWeight="semibold" color="blue.800">
                  • Click any verse to open/update fullscreen display
                </Text>
                <Text>
                  • Display window stays open - just click verses to update it
                </Text>
                <Text>• Press ESC in display window to close it</Text>
                <Text>
                  • Use the screen selector to choose which display to use
                </Text>
              </VStack>
            </Card.Body>
          </Card.Root>
        )}
      </VStack>
    </Flex>
  );
};

export default BibleSearchComponent;