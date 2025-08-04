CREATE TRIGGER trigger_room_allocation_changes
  AFTER INSERT OR UPDATE OR DELETE ON public.room_allocations
  FOR EACH ROW EXECUTE FUNCTION public.handle_room_allocation_changes();