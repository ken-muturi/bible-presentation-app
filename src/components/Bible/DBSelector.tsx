import { Box, chakra } from '@chakra-ui/react'
import { ChangeEvent } from 'react'

interface Database {
  name: string
  userCount?: number
  postCount?: number
  description?: string
  abbreviation?: string
}

interface DatabaseSelectorProps {
  selectedDb: string
  onDbChange: (dbName: string) => void
  databases: Database[]
}

const StyledSelect = chakra('select')

export function DatabaseSelector({ selectedDb, onDbChange, databases = [] }: DatabaseSelectorProps) {
  const handleChange = (e: ChangeEvent<HTMLSelectElement>) => {
    onDbChange(e.target.value)
  }

  return (
    <Box mb={6}>
      <Box as="label" display="block" fontSize="sm" fontWeight="medium" color="gray.700" mb={2}>
        Select Database
      </Box>
      <StyledSelect 
        value={selectedDb} 
        onChange={handleChange}
        width="full"
        px={3}
        py={2}
        border="1px solid"
        borderColor="gray.300"
        borderRadius="md"
        boxShadow="sm"
        bg="white"
        fontSize="sm"
        _focus={{
          outline: 'none',
          borderColor: 'blue.500',
          boxShadow: '0 0 0 2px rgba(59, 130, 246, 0.5)'
        }}
        _hover={{
          borderColor: 'gray.400'
        }}
      >
        <option value="">Choose a database...</option>
        {databases.map((db) => (
          <option key={db.name} value={db.name}>
            {db.description || db.name}
            {db.abbreviation && ` (${db.abbreviation})`}
            {db.userCount && db.postCount && ` (${db.userCount} users, ${db.postCount} posts)`}
          </option>
        ))}
      </StyledSelect>
    </Box>
  )
}